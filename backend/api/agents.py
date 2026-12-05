from fastapi import APIRouter, Depends, HTTPException
from api.auth import get_current_user
from agents.narrative_agent import run as draft
from db.supabase import supabase

router = APIRouter(prefix="/api/agents", tags=["agents"])

@router.post("/narrative/{project_id}")
async def generate_narrative(
    project_id: str,
    user=Depends(get_current_user)
):
    project_res = supabase.table("projects")\
        .select("id, description")\
        .eq("id", project_id)\
        .eq("user_id", user["user_id"])\
        .single()\
        .execute()

    if not project_res.data:
        raise HTTPException(404, "Project not found")

    findings_res = supabase.table("findings")\
        .select("*")\
        .eq("project_id", project_id)\
        .execute()
    
    entities_res = supabase.table("entities")\
        .select("*")\
        .eq("project_id", project_id)\
        .execute()

    chunks_res = supabase.table("chunks")\
        .select("content")\
        .eq("project_id", project_id)\
        .order("chunk_index")\
        .limit(6)\
        .execute()

    doc_excerpts = "\n\n".join(c["content"] for c in (chunks_res.data or []) if c.get("content"))
    description = project_res.data.get("description", "")
    full_context = f"PROJECT DESCRIPTION:\n{description}\n\nDOCUMENT EXCERPTS:\n{doc_excerpts}" if doc_excerpts else description

    story = await draft(
        entities=entities_res.data or [],
        findings=findings_res.data or [],
        context=full_context,
    )

    # Save story to project
    supabase.table("projects")\
        .update({"story_draft": story})\
        .eq("id", project_id)\
        .execute()

    return {"draft": story}
