import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Settings2 } from "lucide-react";
import type { GraphNode, GraphEdge } from "../../api/graph";
import NodeDetailPanel from "./NodeDetailPanel";

// ── Types ───────────────────────────────────────────────────────

interface Pos {
  x: number;
  y: number;
}

interface LayoutNode {
  id: string;
  name: string;
  definition: string;
  pos: Pos;
}

interface GraphSettings {
  nodeSize: number;
  repel: number;       // spacing multiplier for initial layout
  showLabels: boolean;
}

const DEFAULT_SETTINGS: GraphSettings = {
  nodeSize: 7,
  repel: 160,
  showLabels: true,
};

// ── Force constants (tuned for good feel) ────────────────────────
const FORCE = {
  attraction: 0.3,       // same-cluster follow strength
  repulsion: 3,          // cross-cluster push multiplier
  forceRadius: 400,      // max distance for force effects
  maxDisplacement: 40,   // cap per-frame node movement
  overlapRadius: 50,     // short-range universal repulsion radius
  overlapStrength: 5,    // overlap push multiplier
} as const;

const DRAG_THRESHOLD = 4;

// ── Initial layout helpers ──────────────────────────────────────

/** Find connected components via BFS on the edge list. */
function findComponents(
  nodeIds: string[],
  edges: { source: string; target: string }[],
): string[][] {
  const adj = new Map<string, string[]>();
  for (const id of nodeIds) adj.set(id, []);
  for (const e of edges) {
    adj.get(e.source)?.push(e.target);
    adj.get(e.target)?.push(e.source);
  }

  const visited = new Set<string>();
  const components: string[][] = [];

  for (const id of nodeIds) {
    if (visited.has(id)) continue;
    const comp: string[] = [];
    const stack = [id];
    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (visited.has(cur)) continue;
      visited.add(cur);
      comp.push(cur);
      for (const nb of adj.get(cur) || []) {
        if (!visited.has(nb)) stack.push(nb);
      }
    }
    components.push(comp);
  }

  return components;
}

/** Arrange nodes in a circle. */
function circleLayout(ids: string[], radius: number): Map<string, Pos> {
  const map = new Map<string, Pos>();
  const n = ids.length;
  if (n === 0) return map;
  if (n === 1) {
    map.set(ids[0], { x: 0, y: 0 });
    return map;
  }
  for (let i = 0; i < n; i++) {
    const angle = (2 * Math.PI * i) / n - Math.PI / 2;
    map.set(ids[i], {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
    });
  }
  return map;
}

/** Compute initial positions for the whole graph. */
function computeLayout(
  nodes: GraphNode[],
  edges: GraphEdge[],
  spacing: number,
): Map<string, Pos> {
  const positions = new Map<string, Pos>();
  if (nodes.length === 0) return positions;

  const nodeIds = nodes.map((n) => n.id);

  // Find isolated nodes vs connected components
  const connectedIds = new Set<string>();
  for (const e of edges) {
    connectedIds.add(e.source);
    connectedIds.add(e.target);
  }
  const isolatedIds = nodeIds.filter((id) => !connectedIds.has(id));

  // Layout connected components
  const components = findComponents(
    nodeIds.filter((id) => connectedIds.has(id)),
    edges,
  );

  // Arrange components in a row
  const compRadius = spacing * 0.6;
  let cx = 0;
  for (const comp of components) {
    const compSize = comp.length;
    const r = Math.max(compRadius, compSize * spacing * 0.12);
    const layout = circleLayout(comp, r);
    for (const [id, pos] of layout) {
      positions.set(id, { x: pos.x + cx, y: pos.y });
    }
    cx += r * 2.5;
  }

  // Arrange isolated nodes in a grid below
  if (isolatedIds.length > 0) {
    const cols = Math.ceil(Math.sqrt(isolatedIds.length));
    const cellW = spacing * 1.2;
    let ix = 0;
    for (const id of isolatedIds) {
      const row = Math.floor(ix / cols);
      const col = ix % cols;
      positions.set(id, {
        x: col * cellW - ((cols - 1) * cellW) / 2,
        y: 200 + row * cellW,
      });
      ix++;
    }
  }

  return positions;
}

// ── Component ───────────────────────────────────────────────────

interface ConceptGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  topicId: string;
}

export default function ConceptGraph({
  nodes: graphNodes,
  edges: graphEdges,
  topicId,
}: ConceptGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<GraphSettings>(DEFAULT_SETTINGS);

  // ── Node positions ────────────────────────────────────────────

  // Compute layout once when graph data or repel setting changes
  const initialPositions = useMemo(
    () => computeLayout(graphNodes, graphEdges, settings.repel),
    [graphNodes, graphEdges, settings.repel],
  );

  // Live positions (may be modified by drag).  On graph data change,
  // reset to the computed layout via a key stored in state.
  const [layoutKey, setLayoutKey] = useState(0);
  const [positions, setPositions] = useState<Map<string, Pos>>(new Map());

  // Precompute which cluster (connected component) each node belongs to
  const clusterMap = useMemo(() => {
    const nodeIds = graphNodes.map((n) => n.id);
    const components = findComponents(nodeIds, graphEdges);
    const map = new Map<string, number>();
    components.forEach((comp, i) => {
      comp.forEach((id) => map.set(id, i));
    });
    return map;
  }, [graphNodes, graphEdges]);
  const clusterMapRef = useRef(clusterMap);
  clusterMapRef.current = clusterMap;

  // When graph data or repel changes, reset positions from computed layout
  useEffect(() => {
    setPositions(new Map(initialPositions));
  }, [initialPositions]);

  // Build a quick lookup for node data (also mirrored in a ref for
  // the window-level pointerup handler which can't depend on state).
  const nodeMap = useMemo(() => {
    const m = new Map<string, GraphNode>();
    for (const n of graphNodes) m.set(n.id, n);
    return m;
  }, [graphNodes]);
  const nodeMapRef = useRef(nodeMap);
  nodeMapRef.current = nodeMap;

  // ── Viewport (zoom / pan) ─────────────────────────────────────

  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const viewRef = useRef(view);
  viewRef.current = view;

  // ── Drag state ────────────────────────────────────────────────

  const dragRef = useRef<{
    nodeId: string;
    moved: boolean;
    sx: number;   // start sim-x of dragged node
    sy: number;   // start sim-y of dragged node
    lx: number;   // last-frame sim-x (for delta computation)
    ly: number;   // last-frame sim-y
    px: number;   // pointer client-x at start
    py: number;   // pointer client-y at start
  } | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  // Set to true when a drag finishes so the subsequent onClick is ignored
  const suppressClickRef = useRef(false);

  // Pan state
  const panRef = useRef<{ px: number; py: number; vx: number; vy: number } | null>(null);

  // ── Resize ────────────────────────────────────────────────────

  const [size, setSize] = useState({ w: 800, h: 600 });
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Center the graph in the viewport on first load
  const centeredRef = useRef(false);
  useEffect(() => {
    if (centeredRef.current) return;
    if (initialPositions.size === 0) return;
    if (size.w === 0 || size.h === 0) return;

    // Compute centroid of all node positions
    let cx = 0;
    let cy = 0;
    for (const pos of initialPositions.values()) {
      cx += pos.x;
      cy += pos.y;
    }
    cx /= initialPositions.size;
    cy /= initialPositions.size;

    // Shift view so centroid lands at container center
    setView({
      x: size.w / 2 - cx,
      y: size.h / 2 - cy,
      k: 1,
    });
    centeredRef.current = true;
  }, [initialPositions, size]);

  // ── Coordinate helpers ────────────────────────────────────────

  const clientToSim = useCallback(
    (cx: number, cy: number): Pos => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const v = viewRef.current;
      return {
        x: (cx - rect.left - v.x) / v.k,
        y: (cy - rect.top - v.y) / v.k,
      };
    },
    [],
  );

  // ── Window-level pointer events ───────────────────────────────

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (drag) {
        const sim = clientToSim(e.clientX, e.clientY);
        if (!drag.moved) {
          const dx = e.clientX - drag.px;
          const dy = e.clientY - drag.py;
          if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
          drag.moved = true;
          setDragId(drag.nodeId);
        }

        // Frame-to-frame displacement of the dragged node
        let ddx = sim.x - drag.lx;
        let ddy = sim.y - drag.ly;
        ddx = Math.max(-FORCE.maxDisplacement, Math.min(FORCE.maxDisplacement, ddx));
        ddy = Math.max(-FORCE.maxDisplacement, Math.min(FORCE.maxDisplacement, ddy));
        drag.lx = sim.x;
        drag.ly = sim.y;

        const dragCluster = clusterMapRef.current.get(drag.nodeId);

        setPositions((prev) => {
          const next = new Map(prev);
          next.set(drag.nodeId, { x: sim.x, y: sim.y });

          for (const [id, pos] of prev) {
            if (id === drag.nodeId) continue;

            const dist = Math.hypot(sim.x - pos.x, sim.y - pos.y);
            if (dist < 1) continue;

            // ── 1) Overlap avoidance (short-range, always repulse) ──
            if (dist < FORCE.overlapRadius) {
              const t = 1 - dist / FORCE.overlapRadius;
              const force = FORCE.overlapStrength * 6 * t * t;
              const nx = (pos.x - sim.x) / dist;
              const ny = (pos.y - sim.y) / dist;
              const cap = Math.max(FORCE.maxDisplacement * 2, 60);
              next.set(id, {
                x: pos.x + Math.max(-cap, Math.min(cap, nx * force)),
                y: pos.y + Math.max(-cap, Math.min(cap, ny * force)),
              });
              continue;
            }

            if (dist > FORCE.forceRadius) continue;

            // ── 2) Cluster-based forces ────────────────────────────
            const otherCluster = clusterMapRef.current.get(id);

            if (
              dragCluster !== undefined &&
              otherCluster === dragCluster
            ) {
              // ▸ Same cluster → follow the dragged node's movement
              const t = 1 - dist / FORCE.forceRadius;
              const factor = FORCE.attraction * t;
              next.set(id, {
                x: pos.x + Math.max(-FORCE.maxDisplacement, Math.min(FORCE.maxDisplacement, ddx * factor)),
                y: pos.y + Math.max(-FORCE.maxDisplacement, Math.min(FORCE.maxDisplacement, ddy * factor)),
              });
            } else {
              // ▸ Different cluster (or isolated) → repulse away
              const t = 1 - dist / FORCE.forceRadius;
              const force = FORCE.repulsion * 8 * t;
              const nx = (pos.x - sim.x) / dist;
              const ny = (pos.y - sim.y) / dist;
              next.set(id, {
                x: pos.x + Math.max(-FORCE.maxDisplacement, Math.min(FORCE.maxDisplacement, nx * force)),
                y: pos.y + Math.max(-FORCE.maxDisplacement, Math.min(FORCE.maxDisplacement, ny * force)),
              });
            }
          }

          return next;
        });
        return;
      }

      const pan = panRef.current;
      if (pan) {
        setView({
          x: pan.vx + (e.clientX - pan.px),
          y: pan.vy + (e.clientY - pan.py),
          k: viewRef.current.k,
        });
      }
    };

    const onUp = () => {
      const drag = dragRef.current;
      if (drag) {
        if (drag.moved) {
          // A drag just finished — block the subsequent click event
          suppressClickRef.current = true;
        } else {
          // It was a click — open the detail panel
          const gNode = nodeMapRef.current.get(drag.nodeId);
          if (gNode) setSelectedNode(gNode);
        }
        dragRef.current = null;
        setDragId(null);
      }
      panRef.current = null;
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [clientToSim]);

  // ── SVG handlers ──────────────────────────────────────────────

  const handleSvgPointerDown = useCallback((e: React.PointerEvent) => {
    const target = e.target as SVGElement;
    if (target === e.currentTarget || target.classList.contains("bg-layer")) {
      const v = viewRef.current;
      panRef.current = { px: e.clientX, py: e.clientY, vx: v.x, vy: v.y };
    }
  }, []);

  const handleNodePointerDown = useCallback(
    (e: React.PointerEvent, nodeId: string) => {
      e.stopPropagation();
      const sim = clientToSim(e.clientX, e.clientY);
      dragRef.current = {
        nodeId,
        moved: false,
        sx: sim.x,
        sy: sim.y,
        lx: sim.x,
        ly: sim.y,
        px: e.clientX,
        py: e.clientY,
      };
    },
    [clientToSim],
  );

  // ── Zoom ──────────────────────────────────────────────────────

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const scale = e.deltaY > 0 ? 0.92 : 1.08;
    setView((v) => {
      const newK = Math.min(3, Math.max(0.15, v.k * scale));
      const rect = containerRef.current?.getBoundingClientRect();
      const cx = rect ? e.clientX - rect.left : 0;
      const cy = rect ? e.clientY - rect.top : 0;
      return {
        k: newK,
        x: cx - (newK / v.k) * (cx - v.x),
        y: cy - (newK / v.k) * (cy - v.y),
      };
    });
  }, []);

  // ── Re-layout ─────────────────────────────────────────────────

  const relayout = useCallback(() => {
    setPositions(new Map(initialPositions));
  }, [initialPositions]);

  // ── Render ────────────────────────────────────────────────────

  const isEmpty = graphNodes.length === 0;

  if (isEmpty) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="max-w-sm text-center">
          <p className="text-lg font-medium text-gray-300">No concepts yet</p>
          <p className="mt-2 text-sm text-gray-500">
            Start a learning session to extract concepts, then come back to
            see them visualized here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      {/* Settings toggle */}
      <button
        onClick={() => setSettingsOpen((o) => !o)}
        className="absolute right-3 top-3 z-20 flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors"
        style={{
          background: settingsOpen ? "#2d2f35" : "#1e1f22",
          borderColor: "#3f4147",
          color: settingsOpen ? "#dbdee1" : "#949ba4",
        }}
      >
        <Settings2 size={13} />
        Settings
      </button>

      {/* Settings panel */}
      {settingsOpen && (
        <div
          className="absolute right-3 top-12 z-20 w-52 rounded-xl border p-4 space-y-4 text-xs shadow-2xl"
          style={{ background: "#1e1f22", borderColor: "#3f4147" }}
        >
          <p className="font-semibold" style={{ color: "#dbdee1" }}>Graph Settings</p>

          <label className="block space-y-1">
            <span className="flex justify-between" style={{ color: "#949ba4" }}>
              Node size <span style={{ color: "#dbdee1" }}>{settings.nodeSize}px</span>
            </span>
            <input
              type="range" min={3} max={15} step={1}
              value={settings.nodeSize}
              onChange={(e) => setSettings((s) => ({ ...s, nodeSize: Number(e.target.value) }))}
              className="w-full h-1 appearance-none rounded-sm"
              style={{ accentColor: "#818cf8" }}
            />
          </label>

          <label className="block space-y-1">
            <span className="flex justify-between" style={{ color: "#949ba4" }}>
              Spacing <span style={{ color: "#dbdee1" }}>{settings.repel}</span>
            </span>
            <input
              type="range" min={60} max={300} step={10}
              value={settings.repel}
              onChange={(e) => {
                const val = Number(e.target.value);
                setSettings((s) => ({ ...s, repel: val }));
              }}
              className="w-full h-1 appearance-none rounded-sm"
              style={{ accentColor: "#818cf8" }}
            />
          </label>

          <label className="flex items-center justify-between cursor-pointer">
            <span style={{ color: "#949ba4" }}>Show labels</span>
            <button
              role="switch"
              aria-checked={settings.showLabels}
              onClick={() => setSettings((s) => ({ ...s, showLabels: !s.showLabels }))}
              className="relative h-5 w-9 rounded-full transition-colors"
              style={{ background: settings.showLabels ? "#818cf8" : "#3f4147" }}
            >
              <span
                className="absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform"
                style={{ left: settings.showLabels ? "calc(100% - 18px)" : "2px" }}
              />
            </button>
          </label>

          <button
            onClick={relayout}
            className="w-full rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-[#35373c]"
            style={{ borderColor: "#3f4147", color: "#949ba4" }}
          >
            Re-layout all
          </button>
        </div>
      )}

      {/* SVG graph */}
      <div
        ref={containerRef}
        className="h-full w-full overflow-hidden"
        style={{ touchAction: "none" }}
        onWheel={handleWheel}
      >
        <svg
          ref={svgRef}
          width="100%"
          height="100%"
          onPointerDown={handleSvgPointerDown}
          style={{ cursor: dragId ? "grabbing" : "grab" }}
        >
          <rect width="100%" height="100%" fill="transparent" className="bg-layer" />

          <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
            {/* Edges — simple lines */}
            {graphEdges.map((e) => {
              const sp = positions.get(e.source);
              const tp = positions.get(e.target);
              if (!sp || !tp) return null;
              return (
                <line
                  key={e.id}
                  x1={sp.x} y1={sp.y}
                  x2={tp.x} y2={tp.y}
                  stroke="rgba(148,163,184,0.18)"
                  strokeWidth={1}
                />
              );
            })}

            {/* Nodes */}
            {graphNodes.map((n) => {
              const p = positions.get(n.id);
              if (!p) return null;
              const r = settings.nodeSize / view.k;
              const clampedR = Math.max(3, Math.min(r, settings.nodeSize));
              return (
                <g
                  key={n.id}
                  onPointerDown={(e) => handleNodePointerDown(e, n.id)}
                  style={{ cursor: "pointer" }}
                >
                  <circle cx={p.x} cy={p.y} r={clampedR + 8} fill="transparent" />
                  <circle
                    cx={p.x} cy={p.y} r={clampedR}
                    fill="#818cf8"
                    stroke={dragId === n.id ? "#c7d2fe" : "rgba(129,140,248,0.4)"}
                    strokeWidth={1.5 / view.k}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (suppressClickRef.current) {
                        suppressClickRef.current = false;
                        return;
                      }
                      const gNode = nodeMap.get(n.id);
                      if (gNode) setSelectedNode(gNode);
                    }}
                  />
                  {settings.showLabels && (
                    <text
                      x={p.x + clampedR + 5}
                      y={p.y + 4}
                      fill="#cbd5e1"
                      fontSize={Math.max(9, Math.min(12, 12 / view.k))}
                      fontFamily="system-ui, sans-serif"
                      style={{ pointerEvents: "none", userSelect: "none" }}
                    >
                      {n.name}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Node Detail Panel */}
      {selectedNode && (
        <NodeDetailPanel
          node={selectedNode}
          topicId={topicId}
          onClose={() => setSelectedNode(null)}
        />
      )}
    </div>
  );
}
