"""SSE streaming endpoint for live pipeline updates."""

import asyncio
import json
import logging
from dataclasses import dataclass, field
from typing import Callable

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from api.auth import get_current_user
from db.supabase import supabase

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/stream", tags=["stream"])


@dataclass
class _StreamState:
    history: list[dict] = field(default_factory=list)
    subscribers: list[asyncio.Queue] = field(default_factory=list)
    done: bool = False


# Module-level dict of active/recent stream states per project
_streams: dict[str, _StreamState] = {}


async def _cleanup_later(project_id: str, delay: int = 120):
    """Retain replay history briefly after completion, then clean up."""
    await asyncio.sleep(delay)
    state = _streams.get(project_id)
    if state and state.done and not state.subscribers:
        _streams.pop(project_id, None)


def create_queue(project_id: str):
    """Create a replay-capable SSE stream state for a project."""
    _streams[project_id] = _StreamState()


def get_emit_fn(project_id: str) -> Callable:
    """Return an async emit function that buffers and broadcasts events."""
    async def emit(event: str, data: dict):
        state = _streams.get(project_id)
        if not state:
            return
        msg = {"event": event, "data": data}
        state.history.append(msg)
        for q in list(state.subscribers):
            await q.put(msg)
        if event in ("complete", "error"):
            state.done = True
            asyncio.create_task(_cleanup_later(project_id))
    return emit


def _format_sse(msg: dict) -> str:
    event_type = msg.get("event", "message")
    data = json.dumps(msg.get("data", {}))
    return f"event: {event_type}\ndata: {data}\n\n"


async def _event_generator(project_id: str):
    """Generate SSE events, replaying buffered events before live streaming."""
    state = _streams.get(project_id)
    if not state:
        # Check DB in case pipeline already completed before client connected
        try:
            proj = supabase.table("projects").select("status, entity_count, finding_count").eq("id", project_id).single().execute()
            if proj.data and proj.data.get("status") == "complete":
                yield _format_sse({"event": "progress", "data": {"percent": 100}})
                yield _format_sse({
                    "event": "complete",
                    "data": {
                        "message": "Investigation complete",
                        "entity_count": proj.data.get("entity_count", 0),
                        "finding_count": proj.data.get("finding_count", 0),
                    },
                })
                return
        except Exception as e:
            logger.debug(f"Stream fallback DB lookup failed for {project_id}: {e}")

        yield f"event: error\ndata: {json.dumps({'message': 'No active pipeline'})}\n\n"
        return

    sub_queue: asyncio.Queue = asyncio.Queue()
    # Snapshot history and subscribe atomically (single-threaded event loop)
    replayed = list(state.history)
    state.subscribers.append(sub_queue)

    ping_interval = 25  # seconds
    try:
        for msg in replayed:
            yield _format_sse(msg)
            if msg.get("event") in ("complete", "error"):
                return

        if state.done:
            return

        while True:
            try:
                msg = await asyncio.wait_for(sub_queue.get(), timeout=ping_interval)
                yield _format_sse(msg)

                if msg.get("event") in ("complete", "error"):
                    break

            except asyncio.TimeoutError:
                yield f"event: ping\ndata: {json.dumps({'keepalive': True})}\n\n"

    finally:
        if sub_queue in state.subscribers:
            state.subscribers.remove(sub_queue)


@router.get("/{project_id}")
async def stream_pipeline(project_id: str, user: dict = Depends(get_current_user)):
    """SSE endpoint — streams pipeline status, graph updates, and completion."""
    return StreamingResponse(
        _event_generator(project_id),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
