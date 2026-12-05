import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Search,
  X,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import useStore from '../store/useStore';
import api from '../lib/api';

const NODE_COLORS = {
  person: '#facc15',
  organization: '#60a5fa',
  location: '#34d399',
  financial: '#f87171',
  date: '#a78bfa',
  event: '#fb923c',
};

const TYPE_LABELS = {
  person: 'Person',
  organization: 'Org',
  location: 'Location',
  financial: 'Financial',
  date: 'Date',
  event: 'Event',
};

const TYPE_GLYPHS = {
  person: 'P',
  organization: 'O',
  location: 'L',
  financial: '$',
  date: 'D',
  event: 'E',
};

function getEndpointId(endpoint) {
  return typeof endpoint === 'object' && endpoint !== null ? endpoint.id : endpoint;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export default function GraphCanvas() {
  const fgRef = useRef();
  const containerRef = useRef();
  const initialZoomDone = useRef(false);
  const lastBgClickTime = useRef(0);

  const [selectedNode, setSelectedNode] = useState(null);
  const [hoverNode, setHoverNode] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [hiddenTypes, setHiddenTypes] = useState({});
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  const graphData = useStore((s) => s.graphData);
  const setGraphData = useStore((s) => s.setGraphData);
  const projectId = useStore((s) => s.activeProject?.id);

  // Measure container cleanly
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      if (width > 0 && height > 0) {
        setDimensions({ width, height });
      }
    });
    observer.observe(containerRef.current);
    setDimensions({
      width: containerRef.current.clientWidth || 800,
      height: containerRef.current.clientHeight || 600,
    });
    return () => observer.disconnect();
  }, []);

  // Load graph when switching projects
  useEffect(() => {
    if (!projectId) return;

    setGraphData({ nodes: [], links: [] });
    setSelectedNode(null);
    setHoverNode(null);
    setSearchQuery('');
    setHiddenTypes({});
    initialZoomDone.current = false;

    api
      .get(`/api/projects/${projectId}`)
      .then((res) => {
        if (res.data.status === 'complete') {
          api.get(`/api/projects/${projectId}/graph`).then((graphRes) => {
            const nodes = (graphRes.data.entities || graphRes.data.nodes || []).map((e) => ({
              id: e.id,
              name: e.name,
              type: (e.type || 'other').toLowerCase(),
              description: e.description || '',
              suspicion_score: e.suspicion_score || 0,
              color: NODE_COLORS[(e.type || '').toLowerCase()] || '#94a3b8',
              val: (e.suspicion_score || 0) > 6 ? 2.2 : 1.15,
            }));

            const links = (graphRes.data.relationships || graphRes.data.links || []).map((r) => ({
              source: r.entity_a_id || r.source,
              target: r.entity_b_id || r.target,
              label: r.relation_label || r.label || '',
            }));

            setGraphData({ nodes, links });
            setTimeout(() => {
              fgRef.current?.zoomToFit(550, 90);
            }, 900);
          });
        }
      })
      .catch((err) => console.error('Project load error:', err));

    return () => {
      setGraphData({ nodes: [], links: [] });
      setSelectedNode(null);
      setHoverNode(null);
    };
  }, [projectId, setGraphData]);

  // Filter nodes & assign curvature to parallel edges so they never overlap
  const displayData = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const visibleNodes = graphData.nodes.filter((n) => {
      const t = (n.type || 'other').toLowerCase();
      if (hiddenTypes[t]) return false;
      if (query && !(n.name || '').toLowerCase().includes(query)) return false;
      return true;
    });

    const visibleIds = new Set(visibleNodes.map((n) => n.id));
    const pairCounts = {};
    const pairSeen = {};

    const filteredLinks = graphData.links.filter((l) => {
      const src = getEndpointId(l.source);
      const tgt = getEndpointId(l.target);
      return visibleIds.has(src) && visibleIds.has(tgt);
    });

    filteredLinks.forEach((l) => {
      const src = getEndpointId(l.source);
      const tgt = getEndpointId(l.target);
      const key = src < tgt ? `${src}__${tgt}` : `${tgt}__${src}`;
      pairCounts[key] = (pairCounts[key] || 0) + 1;
    });

    const visibleLinks = filteredLinks.map((l) => {
      const src = getEndpointId(l.source);
      const tgt = getEndpointId(l.target);
      const key = src < tgt ? `${src}__${tgt}` : `${tgt}__${src}`;
      const total = pairCounts[key] || 1;
      const idx = pairSeen[key] || 0;
      pairSeen[key] = idx + 1;

      let curvature = 0.08;
      if (src === tgt) {
        curvature = 0.45;
      } else if (total > 1) {
        const offset = idx - (total - 1) / 2;
        curvature = offset * 0.22;
      }
      return { ...l, curvature };
    });

    return { nodes: visibleNodes, links: visibleLinks };
  }, [graphData.nodes, graphData.links, hiddenTypes, searchQuery]);

  // Count nodes per type for legend pills
  const typeCounts = useMemo(() => {
    const counts = {};
    graphData.nodes.forEach((n) => {
      const t = (n.type || 'other').toLowerCase();
      counts[t] = (counts[t] || 0) + 1;
    });
    return counts;
  }, [graphData.nodes]);

  // Compute degree & 1-hop neighbors for focus highlighting
  const { focusNodeId, neighborIds, degreeMap } = useMemo(() => {
    const active = hoverNode || selectedNode;
    const fId = active ? active.id : null;
    const neighbors = new Set();
    const degrees = {};

    displayData.links.forEach((l) => {
      const src = getEndpointId(l.source);
      const tgt = getEndpointId(l.target);
      degrees[src] = (degrees[src] || 0) + 1;
      degrees[tgt] = (degrees[tgt] || 0) + 1;
      if (fId) {
        if (src === fId) neighbors.add(tgt);
        if (tgt === fId) neighbors.add(src);
      }
    });

    return { focusNodeId: fId, neighborIds: neighbors, degreeMap: degrees };
  }, [hoverNode, selectedNode, displayData.links]);

  // Connections list for the selected entity inspector
  const selectedConnections = useMemo(() => {
    if (!selectedNode) return [];
    const nodeById = new Map(graphData.nodes.map((n) => [n.id, n]));
    const conns = [];
    graphData.links.forEach((l) => {
      const src = getEndpointId(l.source);
      const tgt = getEndpointId(l.target);
      if (src === selectedNode.id && nodeById.has(tgt)) {
        conns.push({ direction: 'out', label: l.label || 'related to', peer: nodeById.get(tgt) });
      } else if (tgt === selectedNode.id && nodeById.has(src)) {
        conns.push({ direction: 'in', label: l.label || 'related to', peer: nodeById.get(src) });
      }
    });
    return conns;
  }, [selectedNode, graphData.nodes, graphData.links]);

  // Tune force physics for balanced spacing
  useEffect(() => {
    if (!fgRef.current || displayData.nodes.length === 0) return;
    const fg = fgRef.current;

    const charge = fg.d3Force('charge');
    if (charge) {
      charge.strength(-360);
      if (typeof charge.distanceMax === 'function') charge.distanceMax(420);
    }
    const linkForce = fg.d3Force('link');
    if (linkForce) {
      linkForce.distance(135);
    }
    const centerForce = fg.d3Force('center');
    if (centerForce) {
      centerForce.strength(0.35);
    }

    const timer = setTimeout(() => {
      fgRef.current?.zoomToFit(450, 90);
    }, 400);
    return () => clearTimeout(timer);
  }, [displayData.nodes.length]);

  const focusOnNode = useCallback(
    (node) => {
      if (!node) return;
      displayData.nodes.forEach((n) => {
        if (Number.isFinite(n.x) && Number.isFinite(n.y)) {
          n.fx = n.x;
          n.fy = n.y;
        }
      });
      setSelectedNode(node);
      if (Number.isFinite(node.x) && Number.isFinite(node.y)) {
        fgRef.current?.centerAt(node.x, node.y, 600);
        fgRef.current?.zoom(2.2, 600);
      }
    },
    [displayData.nodes]
  );

  const handleBackgroundClick = useCallback(() => {
    const now = Date.now();
    const elapsed = now - lastBgClickTime.current;
    lastBgClickTime.current = now;

    displayData.nodes.forEach((n) => {
      n.fx = undefined;
      n.fy = undefined;
    });
    setSelectedNode(null);

    if (elapsed < 300) {
      fgRef.current?.zoomToFit(500, 90);
    }
  }, [displayData.nodes]);

  const toggleType = (type) => {
    setHiddenTypes((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  const handleZoomIn = () => {
    const current = fgRef.current?.zoom() || 1;
    fgRef.current?.zoom(Math.min(current * 1.35, 6), 250);
  };

  const handleZoomOut = () => {
    const current = fgRef.current?.zoom() || 1;
    fgRef.current?.zoom(Math.max(current / 1.35, 0.25), 250);
  };

  const handleFitView = () => {
    fgRef.current?.zoomToFit(450, 90);
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden select-none"
      style={{
        backgroundColor: '#030712',
        backgroundImage:
          'radial-gradient(circle at 50% 45%, rgba(30, 41, 59, 0.28) 0%, rgba(3, 7, 18, 0.96) 72%), radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 26px 26px',
      }}
    >
      {/* EMPTY STATE */}
      {graphData.nodes.length === 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500 pointer-events-none z-10">
          <div className="w-16 h-16 rounded-2xl bg-surface/80 border border-border flex items-center justify-center text-3xl mb-3 shadow-lg">
            🕸️
          </div>
          <p className="text-sm font-mono text-gray-400">Waiting for entity extraction...</p>
          <p className="text-xs text-gray-600 mt-1">Entities and links will appear here live</p>
        </div>
      )}

      {/* TOP-LEFT: SEARCH & LEGEND FILTER BAR */}
      {graphData.nodes.length > 0 && (
        <div className="absolute top-3 left-3 right-28 z-20 flex flex-wrap items-center gap-2 pointer-events-none">
          <div className="relative pointer-events-auto">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter entities..."
              className="w-44 md:w-52 bg-gray-900/85 backdrop-blur-md border border-gray-700/80 rounded-lg pl-8 pr-7 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-accent/70 shadow-lg"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                title="Clear filter"
              >
                <X size={12} />
              </button>
            )}
          </div>

          <div className="hidden sm:flex flex-wrap items-center gap-1.5 pointer-events-auto">
            {Object.entries(TYPE_LABELS).map(([type, label]) => {
              const count = typeCounts[type] || 0;
              if (count === 0) return null;
              const hidden = !!hiddenTypes[type];
              return (
                <button
                  key={type}
                  onClick={() => toggleType(type)}
                  title={hidden ? `Show ${label}` : `Hide ${label}`}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border backdrop-blur-md transition-all shadow-sm ${
                    hidden
                      ? 'bg-gray-900/50 border-gray-800 text-gray-500 opacity-55'
                      : 'bg-gray-900/85 border-gray-700/80 text-gray-200 hover:border-gray-500'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: NODE_COLORS[type] }}
                  />
                  <span>{label}</span>
                  <span className="text-[10px] text-gray-400">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TOP-RIGHT: STATS + ZOOM CONTROLS */}
      {graphData.nodes.length > 0 && (
        <div className="absolute top-3 right-3 z-20 flex flex-col items-end gap-2">
          <div className="px-2.5 py-1 rounded-lg bg-gray-900/85 backdrop-blur-md border border-gray-700/80 text-[11px] font-mono text-gray-300 shadow-lg">
            {displayData.nodes.length} nodes · {displayData.links.length} links
          </div>
          <div className="flex flex-col bg-gray-900/85 backdrop-blur-md border border-gray-700/80 rounded-lg overflow-hidden shadow-lg">
            <button
              onClick={handleZoomIn}
              title="Zoom in"
              className="p-2 text-gray-300 hover:text-white hover:bg-white/10 transition-colors border-b border-gray-800"
            >
              <ZoomIn size={14} />
            </button>
            <button
              onClick={handleZoomOut}
              title="Zoom out"
              className="p-2 text-gray-300 hover:text-white hover:bg-white/10 transition-colors border-b border-gray-800"
            >
              <ZoomOut size={14} />
            </button>
            <button
              onClick={handleFitView}
              title="Fit graph to view"
              className="p-2 text-gray-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              <Maximize2 size={14} />
            </button>
          </div>
        </div>
      )}

      {/* FORCE GRAPH */}
      <ForceGraph2D
        ref={fgRef}
        width={dimensions.width}
        height={dimensions.height}
        graphData={displayData}
        onNodeHover={(node) => {
          setHoverNode(node || null);
          if (containerRef.current) {
            containerRef.current.style.cursor = node ? 'pointer' : 'grab';
          }
        }}
        onNodeClick={focusOnNode}
        onBackgroundClick={handleBackgroundClick}
        linkCurvature="curvature"
        linkColor={(link) => {
          if (!focusNodeId) return 'rgba(148, 163, 184, 0.28)';
          const src = getEndpointId(link.source);
          const tgt = getEndpointId(link.target);
          return src === focusNodeId || tgt === focusNodeId
            ? 'rgba(250, 204, 21, 0.78)'
            : 'rgba(148, 163, 184, 0.06)';
        }}
        linkWidth={(link) => {
          if (!focusNodeId) return 1.3;
          const src = getEndpointId(link.source);
          const tgt = getEndpointId(link.target);
          return src === focusNodeId || tgt === focusNodeId ? 2.2 : 0.8;
        }}
        linkDirectionalArrowLength={4.5}
        linkDirectionalArrowRelPos={0.86}
        linkDirectionalArrowColor={(link) => {
          if (!focusNodeId) return 'rgba(203, 213, 225, 0.45)';
          const src = getEndpointId(link.source);
          const tgt = getEndpointId(link.target);
          return src === focusNodeId || tgt === focusNodeId
            ? 'rgba(250, 204, 21, 0.95)'
            : 'rgba(148, 163, 184, 0.08)';
        }}
        linkDirectionalParticles={(link) => {
          if (!focusNodeId) return 0;
          const src = getEndpointId(link.source);
          const tgt = getEndpointId(link.target);
          return src === focusNodeId || tgt === focusNodeId ? 2 : 0;
        }}
        linkDirectionalParticleWidth={2.2}
        linkDirectionalParticleColor={() => '#facc15'}
        linkCanvasObjectMode={() => 'after'}
        linkCanvasObject={(link, ctx, globalScale) => {
          const src = link.source;
          const tgt = link.target;
          if (
            !src ||
            !tgt ||
            !Number.isFinite(src.x) ||
            !Number.isFinite(src.y) ||
            !Number.isFinite(tgt.x) ||
            !Number.isFinite(tgt.y)
          ) {
            return;
          }

          const isHighlighted =
            focusNodeId && (src.id === focusNodeId || tgt.id === focusNodeId);
          if (!isHighlighted && globalScale < 1.25) return;
          if (!link.label) return;

          let midX = (src.x + tgt.x) / 2;
          let midY = (src.y + tgt.y) / 2;
          if (Array.isArray(link.__controlPoints) && link.__controlPoints.length >= 2) {
            midX = 0.25 * src.x + 0.5 * link.__controlPoints[0] + 0.25 * tgt.x;
            midY = 0.25 * src.y + 0.5 * link.__controlPoints[1] + 0.25 * tgt.y;
          }
          const label = link.label.length > 26 ? `${link.label.slice(0, 24)}…` : link.label;
          const fontSize = Math.max(8, 10 / Math.max(globalScale, 0.7));

          ctx.save();
          ctx.font = `500 ${fontSize}px Inter, system-ui, sans-serif`;
          const textWidth = ctx.measureText(label).width;
          const padX = fontSize * 0.45;
          const padY = fontSize * 0.28;
          const boxW = textWidth + padX * 2;
          const boxH = fontSize + padY * 2;

          ctx.fillStyle = isHighlighted ? 'rgba(15, 23, 42, 0.92)' : 'rgba(15, 23, 42, 0.75)';
          drawRoundedRect(ctx, midX - boxW / 2, midY - boxH / 2, boxW, boxH, 4);
          ctx.fill();

          if (isHighlighted) {
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
            ctx.lineWidth = 0.8 / Math.max(globalScale, 0.6);
            ctx.stroke();
          }

          ctx.fillStyle = isHighlighted ? '#fde047' : 'rgba(203, 213, 225, 0.85)';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, midX, midY);
          ctx.restore();
        }}
        nodeCanvasObject={(node, ctx, globalScale) => {
          if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) return;

          const degree = degreeMap[node.id] || 0;
          const isSuspicious = (node.suspicion_score || 0) > 6;
          const isFocus = focusNodeId === node.id;
          const isNeighbor = neighborIds.has(node.id);
          const dimmed = focusNodeId && !isFocus && !isNeighbor;

          const baseRadius = 7.5 + Math.min(degree, 8) * 0.75 + (isSuspicious ? 2.5 : 0);
          const color = node.color || NODE_COLORS[node.type] || '#94a3b8';

          ctx.save();
          ctx.globalAlpha = dimmed ? 0.16 : 1;

          // Ambient soft glow
          const glowRadius = baseRadius + (isFocus ? 10 : isSuspicious ? 8 : 4);
          const grad = ctx.createRadialGradient(
            node.x,
            node.y,
            baseRadius * 0.3,
            node.x,
            node.y,
            glowRadius
          );
          grad.addColorStop(0, isSuspicious ? 'rgba(248, 113, 113, 0.45)' : `${color}44`);
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.beginPath();
          ctx.arc(node.x, node.y, glowRadius, 0, 2 * Math.PI);
          ctx.fillStyle = grad;
          ctx.fill();

          // Focus or high-suspicion outer ring
          if (isFocus || isSuspicious) {
            ctx.beginPath();
            ctx.arc(node.x, node.y, baseRadius + 3.2, 0, 2 * Math.PI);
            ctx.strokeStyle = isFocus ? '#ffffff' : 'rgba(248, 113, 113, 0.8)';
            ctx.lineWidth = isFocus ? 1.8 : 1.2;
            ctx.stroke();
          }

          // Dark outer shell + colored core for crisp contrast
          ctx.beginPath();
          ctx.arc(node.x, node.y, baseRadius, 0, 2 * Math.PI);
          ctx.fillStyle = '#0f172a';
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.2;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(node.x, node.y, baseRadius * 0.72, 0, 2 * Math.PI);
          ctx.fillStyle = color;
          ctx.fill();

          // Crisp type glyph inside the node
          const glyph = TYPE_GLYPHS[node.type] || '•';
          ctx.font = `700 ${Math.max(6, baseRadius * 0.78)}px Inter, system-ui, sans-serif`;
          ctx.fillStyle = '#030712';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(glyph, node.x, node.y + 0.4);

          // Pill-backed entity label
          const showLabel = isFocus || isNeighbor || globalScale >= 0.55 || degree >= 2;
          if (showLabel && node.name) {
            const rawName = node.name;
            const label =
              isFocus || isNeighbor || rawName.length <= 22
                ? rawName
                : `${rawName.slice(0, 20)}…`;

            const fontSize = 11 / Math.max(globalScale, 0.55);
            ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
            const textWidth = ctx.measureText(label).width;
            const padX = fontSize * 0.5;
            const padY = fontSize * 0.28;
            const boxW = textWidth + padX * 2;
            const boxH = fontSize + padY * 2;
            const labelY = node.y + baseRadius + 5;

            ctx.fillStyle = isFocus ? 'rgba(15, 23, 42, 0.95)' : 'rgba(3, 7, 18, 0.82)';
            drawRoundedRect(ctx, node.x - boxW / 2, labelY, boxW, boxH, 4);
            ctx.fill();

            ctx.strokeStyle = isFocus ? color : 'rgba(148, 163, 184, 0.22)';
            ctx.lineWidth = 0.8 / Math.max(globalScale, 0.6);
            ctx.stroke();

            ctx.fillStyle = isFocus ? '#ffffff' : 'rgba(241, 245, 249, 0.95)';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, node.x, labelY + boxH / 2);
          }

          ctx.restore();
        }}
        nodePointerAreaPaint={(node, color, ctx) => {
          if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) return;
          const degree = degreeMap[node.id] || 0;
          const baseRadius = 7.5 + Math.min(degree, 8) * 0.75 + 4;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(node.x, node.y, baseRadius, 0, 2 * Math.PI);
          ctx.fill();
        }}
        onEngineStop={() => {
          if (!initialZoomDone.current && displayData.nodes.length > 0) {
            fgRef.current?.zoomToFit(500, 90);
            initialZoomDone.current = true;
          }
        }}
        cooldownTicks={140}
        warmupTicks={25}
        d3AlphaDecay={0.02}
        d3VelocityDecay={0.28}
        enableNodeDrag={true}
        enableZoomInteraction={true}
      />

      {/* SELECTED NODE INSPECTOR */}
      {selectedNode && (
        <div className="absolute bottom-4 left-4 w-72 max-h-[60%] flex flex-col bg-gray-900/95 backdrop-blur-md border border-gray-700/90 rounded-xl p-4 shadow-2xl z-20">
          <div className="flex justify-between items-center mb-2">
            <span
              className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-white/5 border border-white/10"
              style={{ color: NODE_COLORS[selectedNode.type] || '#e2e8f0' }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: NODE_COLORS[selectedNode.type] || '#e2e8f0' }}
              />
              {selectedNode.type}
            </span>
            <button
              onClick={handleBackgroundClick}
              className="text-gray-400 hover:text-white p-1 rounded-md hover:bg-white/10 transition-colors"
              title="Close inspector"
            >
              <X size={14} />
            </button>
          </div>

          <p className="text-white font-bold text-sm leading-snug mb-1">{selectedNode.name}</p>
          <p className="text-gray-400 text-xs mb-3 leading-relaxed">
            {selectedNode.description || 'No description available'}
          </p>

          <div className="flex justify-between items-center py-2 border-y border-gray-800 mb-2">
            <span className="text-xs text-gray-400 flex items-center gap-1.5">
              <ShieldAlert size={13} className="text-gray-500" />
              Suspicion Score
            </span>
            <span
              className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                (selectedNode.suspicion_score || 0) > 6
                  ? 'bg-red-900/60 text-red-300 border border-red-500/30'
                  : (selectedNode.suspicion_score || 0) > 3
                  ? 'bg-yellow-900/60 text-yellow-300 border border-yellow-500/30'
                  : 'bg-gray-800 text-gray-300 border border-gray-700'
              }`}
            >
              {selectedNode.suspicion_score || 0}/10
            </span>
          </div>

          {selectedConnections.length > 0 && (
            <div className="flex-1 overflow-y-auto pr-1 space-y-1.5 mt-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                Connections ({selectedConnections.length})
              </p>
              {selectedConnections.map((conn, idx) => (
                <button
                  key={`${conn.peer.id}-${idx}`}
                  onClick={() => focusOnNode(conn.peer)}
                  className="w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-black/30 hover:bg-white/10 border border-gray-800 hover:border-gray-600 transition-colors text-xs"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: conn.peer.color || '#94a3b8' }}
                  />
                  <span className="text-gray-400 truncate max-w-[90px]">{conn.label}</span>
                  <ArrowRight size={11} className="text-gray-600 shrink-0" />
                  <span className="text-gray-100 font-medium truncate">{conn.peer.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
