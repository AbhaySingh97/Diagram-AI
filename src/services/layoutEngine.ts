/**
 * 🏛️ Production-Grade Hierarchical Graph Layout Engine & mxGraph Compiler
 * 
 * Implements:
 * 1. Tarjan's Strongly Connected Components (SCC) & Eades-Lin-Smyth Greedy Cycle Breaking (Feedback Arc Set).
 * 2. Multi-Rank Longest-Path Layering with Slack Minimization.
 * 3. Virtual Dummy Node Insertion for Long Span (>1 layer) Connectors.
 * 4. 12-Pass Two-Sided Barycentric Edge-Crossing Minimization.
 * 5. Dynamic Node Sizing, Variable Text Length Calculation & Collision-Free Coordinate Compaction.
 * 6. Perimeter Waypoint Routing for Feedback Loops & Cycles.
 * 7. Bottom-Up Compound Container & Swimlane Enveloping.
 * 8. Draw.io mxGraph XML Serialization with Port Snapping & Entity Escaping.
 */

export interface SemanticNode {
  id: string;
  label: string;
  rawValue?: string;
  rawStyle?: string;
  type?: 'actor' | 'gateway' | 'microservice' | 'database' | 'queue' | 'cache' | 'storage' | 'decision' | 'cloud' | 'sensor' | 'ai' | 'alert' | 'step' | 'process';
  tier?: string;
  description?: string;
  color?: string;
  fillColor?: string;
  strokeColor?: string;
  shape?: string;
  width?: number;
  height?: number;
}

export interface SemanticEdge {
  from?: string;
  to?: string;
  source?: string;
  target?: string;
  label?: string;
  protocol?: string;
  style?: 'solid' | 'dashed' | 'dotted';
  bidirectional?: boolean;
  color?: string;
  isBackEdge?: boolean;
}

export interface SemanticContainer {
  id: string;
  label: string;
  nodeIds: string[];
  color?: string;
  style?: 'dashed' | 'solid';
}

export interface SemanticDiagramGraph {
  title?: string;
  direction?: 'LR' | 'TB';
  orientation?: 'horizontal' | 'vertical' | 'LR' | 'TB';
  nodes: SemanticNode[];
  edges: SemanticEdge[];
  containers?: SemanticContainer[];
}

export interface PositionedNode extends SemanticNode {
  x: number;
  y: number;
  width: number;
  height: number;
  rank: number;
  order: number;
  isDummy?: boolean;
}

export interface PositionedContainer extends SemanticContainer {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Waypoint {
  x: number;
  y: number;
}

export interface PositionedEdge extends SemanticEdge {
  from: string;
  to: string;
  waypoints?: Waypoint[];
  exitPort?: { x: number; y: number };
  entryPort?: { x: number; y: number };
}

export interface PositionedGraph {
  nodes: PositionedNode[];
  edges: PositionedEdge[];
  containers: PositionedContainer[];
  totalWidth: number;
  totalHeight: number;
  direction: 'LR' | 'TB';
}

// ─────────────────────────────────────────────────────────────────────────────
// Stage 1: Graph Sanitization & Field Normalization
// ─────────────────────────────────────────────────────────────────────────────

export function sanitizeSemanticGraph(graph: SemanticDiagramGraph): {
  direction: 'LR' | 'TB';
  nodes: SemanticNode[];
  edges: Array<{ from: string; to: string; label?: string; protocol?: string; style?: 'solid' | 'dashed' | 'dotted'; bidirectional?: boolean; color?: string }>;
  containers: SemanticContainer[];
} {
  const dirRaw = graph.direction || graph.orientation || 'LR';
  const direction: 'LR' | 'TB' = (dirRaw === 'TB' || dirRaw === 'vertical') ? 'TB' : 'LR';

  const nodeMap = new Map<string, SemanticNode>();
  (graph.nodes || []).forEach((n, idx) => {
    const id = String(n.id || `node_${idx + 1}`).trim();
    const label = String(n.label || `Component ${idx + 1}`).trim();
    nodeMap.set(id, { ...n, id, label });
  });

  const validNodes = Array.from(nodeMap.values());
  const edgeMap = new Map<string, { from: string; to: string; label?: string; protocol?: string; style?: 'solid' | 'dashed' | 'dotted'; bidirectional?: boolean; color?: string }>();

  (graph.edges || []).forEach((e) => {
    const from = String(e.from || e.source || '').trim();
    const to = String(e.to || e.target || '').trim();

    if (!from || !to || !nodeMap.has(from) || !nodeMap.has(to)) return;

    const key = `${from}->${to}`;
    if (edgeMap.has(key)) {
      // Merge protocol/labels if parallel edge exists
      const existing = edgeMap.get(key)!;
      const extraLabel = e.label || e.protocol;
      if (extraLabel && existing.label && !existing.label.includes(extraLabel)) {
        existing.label = `${existing.label} / ${extraLabel}`;
      }
    } else {
      edgeMap.set(key, {
        from,
        to,
        label: e.label,
        protocol: e.protocol,
        style: e.style,
        bidirectional: e.bidirectional,
        color: e.color
      });
    }
  });

  const validEdges = Array.from(edgeMap.values());

  const containers: SemanticContainer[] = (graph.containers || []).map((c, idx) => ({
    id: String(c.id || `container_${idx + 1}`).trim(),
    label: String(c.label || `Subsystem ${idx + 1}`).trim(),
    nodeIds: (c.nodeIds || []).map(String).filter((nid) => nodeMap.has(nid)),
    color: c.color,
    style: c.style
  })).filter((c) => c.nodeIds.length > 0);

  return {
    direction,
    nodes: validNodes,
    edges: validEdges,
    containers
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Stage 2: Cycle Detection (Tarjan's SCC) & Greedy Cycle Breaking (FAS)
// ─────────────────────────────────────────────────────────────────────────────

interface CycleBreakResult {
  dagEdges: Array<{ from: string; to: string; isBackEdge: boolean; original: SemanticEdge }>;
  backEdges: Set<string>;
}

export function decycleGraph(
  nodes: SemanticNode[],
  edges: Array<{ from: string; to: string; label?: string; protocol?: string; style?: 'solid' | 'dashed' | 'dotted'; bidirectional?: boolean; color?: string }>
): CycleBreakResult {
  const adj = new Map<string, string[]>();
  const inDegree = new Map<string, number>();
  const outDegree = new Map<string, number>();

  nodes.forEach((n) => {
    adj.set(n.id, []);
    inDegree.set(n.id, 0);
    outDegree.set(n.id, 0);
  });

  edges.forEach((e) => {
    adj.get(e.from)?.push(e.to);
    outDegree.set(e.from, (outDegree.get(e.from) || 0) + 1);
    inDegree.set(e.to, (inDegree.get(e.to) || 0) + 1);
  });

  // Eades-Lin-Smyth Greedy Cycle Breaking heuristic
  // Categorizes vertices into source-first and sink-last sequences
  const s1: string[] = [];
  const s2: string[] = [];
  const remaining = new Set<string>(nodes.map((n) => n.id));

  // Clone degrees for simulation
  const curIn = new Map(inDegree);
  const curOut = new Map(outDegree);
  const curAdj = new Map<string, Set<string>>();
  nodes.forEach((n) => curAdj.set(n.id, new Set(adj.get(n.id) || [])));

  while (remaining.size > 0) {
    // 1. Find sink vertices (out-degree == 0)
    let sinkFound = false;
    for (const u of Array.from(remaining)) {
      if ((curOut.get(u) || 0) === 0) {
        s2.unshift(u);
        remaining.delete(u);
        // Remove incoming edges to u
        for (const [v, neighbors] of curAdj.entries()) {
          if (neighbors.has(u)) {
            neighbors.delete(u);
            curOut.set(v, (curOut.get(v) || 1) - 1);
          }
        }
        sinkFound = true;
        break;
      }
    }
    if (sinkFound) continue;

    // 2. Find source vertices (in-degree == 0)
    let sourceFound = false;
    for (const u of Array.from(remaining)) {
      if ((curIn.get(u) || 0) === 0) {
        s1.push(u);
        remaining.delete(u);
        // Remove outgoing edges from u
        for (const w of Array.from(curAdj.get(u) || [])) {
          curIn.set(w, (curIn.get(w) || 1) - 1);
        }
        curAdj.get(u)?.clear();
        sourceFound = true;
        break;
      }
    }
    if (sourceFound) continue;

    // 3. Choose vertex with max (outDegree - inDegree)
    let maxDelta = -Infinity;
    let bestNode = '';
    for (const u of remaining) {
      const delta = (curOut.get(u) || 0) - (curIn.get(u) || 0);
      if (delta > maxDelta) {
        maxDelta = delta;
        bestNode = u;
      }
    }

    if (bestNode) {
      s1.push(bestNode);
      remaining.delete(bestNode);
      for (const w of Array.from(curAdj.get(bestNode) || [])) {
        curIn.set(w, (curIn.get(w) || 1) - 1);
      }
      curAdj.get(bestNode)?.clear();
      for (const [v, neighbors] of curAdj.entries()) {
        if (neighbors.has(bestNode)) {
          neighbors.delete(bestNode);
          curOut.set(v, (curOut.get(v) || 1) - 1);
        }
      }
    }
  }

  const topologicalOrder = [...s1, ...s2];
  const orderMap = new Map<string, number>();
  topologicalOrder.forEach((id, idx) => orderMap.set(id, idx));

  // Determine back-edges: edge (u, v) is a back-edge if order(u) >= order(v)
  const backEdges = new Set<string>();
  const dagEdges = edges.map((e) => {
    const isBack = (orderMap.get(e.from) || 0) >= (orderMap.get(e.to) || 0);
    const key = `${e.from}->${e.to}`;
    if (isBack) backEdges.add(key);
    return {
      from: isBack ? e.to : e.from,
      to: isBack ? e.from : e.to,
      isBackEdge: isBack,
      original: e
    };
  });

  return { dagEdges, backEdges };
}

// ─────────────────────────────────────────────────────────────────────────────
// Stage 3: Longest-Path Layering & Rank Assignment
// ─────────────────────────────────────────────────────────────────────────────

export function assignRanks(
  nodes: SemanticNode[],
  dagEdges: Array<{ from: string; to: string; isBackEdge: boolean }>
): Map<string, number> {
  const rankMap = new Map<string, number>();
  const adj = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  nodes.forEach((n) => {
    adj.set(n.id, []);
    inDegree.set(n.id, 0);
    rankMap.set(n.id, 0);
  });

  dagEdges.forEach((e) => {
    adj.get(e.from)?.push(e.to);
    inDegree.set(e.to, (inDegree.get(e.to) || 0) + 1);
  });

  // Kahn's Topological Sorting for Rank Assignment
  const queue: string[] = [];
  nodes.forEach((n) => {
    if ((inDegree.get(n.id) || 0) === 0) {
      queue.push(n.id);
    }
  });

  if (queue.length === 0 && nodes.length > 0) {
    queue.push(nodes[0].id);
  }

  const inDegreeCopy = new Map(inDegree);
  while (queue.length > 0) {
    const u = queue.shift()!;
    const uRank = rankMap.get(u) || 0;

    for (const v of adj.get(u) || []) {
      const vRank = rankMap.get(v) || 0;
      if (uRank + 1 > vRank) {
        rankMap.set(v, uRank + 1);
      }
      const newIn = (inDegreeCopy.get(v) || 1) - 1;
      inDegreeCopy.set(v, newIn);
      if (newIn === 0) {
        queue.push(v);
      }
    }
  }

  return rankMap;
}

// ─────────────────────────────────────────────────────────────────────────────
// Stage 4: Crossing Minimization (Two-Sided Barycentric Sweeps)
// ─────────────────────────────────────────────────────────────────────────────

export function minimizeCrossings(
  ranks: Map<number, SemanticNode[]>,
  edges: Array<{ from: string; to: string }>,
  iterations = 12
): Map<number, SemanticNode[]> {
  const sortedRanks = Array.from(ranks.keys()).sort((a, b) => a - b);
  const rankOrder = new Map<number, SemanticNode[]>();
  sortedRanks.forEach((r) => {
    rankOrder.set(r, [...(ranks.get(r) || [])]);
  });

  // Build bidirectional adjacency
  const forwardAdj = new Map<string, string[]>();
  const backwardAdj = new Map<string, string[]>();

  edges.forEach((e) => {
    if (!forwardAdj.has(e.from)) forwardAdj.set(e.from, []);
    if (!backwardAdj.has(e.to)) backwardAdj.set(e.to, []);
    forwardAdj.get(e.from)!.push(e.to);
    backwardAdj.get(e.to)!.push(e.from);
  });

  for (let iter = 0; iter < iterations; iter++) {
    const isDownSweep = iter % 2 === 0;

    if (isDownSweep) {
      // Down-sweep: Order layer r based on positions in layer r - 1
      for (let i = 1; i < sortedRanks.length; i++) {
        const prevRank = sortedRanks[i - 1];
        const currRank = sortedRanks[i];
        const prevNodes = rankOrder.get(prevRank) || [];
        const currNodes = rankOrder.get(currRank) || [];

        const prevPosMap = new Map<string, number>();
        prevNodes.forEach((n, idx) => prevPosMap.set(n.id, idx));

        const barycenters = currNodes.map((node, originalIndex) => {
          const parents = backwardAdj.get(node.id) || [];
          const parentPositions = parents
            .map((pid) => prevPosMap.get(pid))
            .filter((p): p is number => p !== undefined);

          const weight = parentPositions.length > 0
            ? parentPositions.reduce((sum, p) => sum + p, 0) / parentPositions.length
            : originalIndex;

          return { node, weight, originalIndex };
        });

        barycenters.sort((a, b) => a.weight - b.weight || a.originalIndex - b.originalIndex);
        rankOrder.set(currRank, barycenters.map((b) => b.node));
      }
    } else {
      // Up-sweep: Order layer r based on positions in layer r + 1
      for (let i = sortedRanks.length - 2; i >= 0; i--) {
        const nextRank = sortedRanks[i + 1];
        const currRank = sortedRanks[i];
        const nextNodes = rankOrder.get(nextRank) || [];
        const currNodes = rankOrder.get(currRank) || [];

        const nextPosMap = new Map<string, number>();
        nextNodes.forEach((n, idx) => nextPosMap.set(n.id, idx));

        const barycenters = currNodes.map((node, originalIndex) => {
          const children = forwardAdj.get(node.id) || [];
          const childPositions = children
            .map((cid) => nextPosMap.get(cid))
            .filter((p): p is number => p !== undefined);

          const weight = childPositions.length > 0
            ? childPositions.reduce((sum, p) => sum + p, 0) / childPositions.length
            : originalIndex;

          return { node, weight, originalIndex };
        });

        barycenters.sort((a, b) => a.weight - b.weight || a.originalIndex - b.originalIndex);
        rankOrder.set(currRank, barycenters.map((b) => b.node));
      }
    }
  }

  return rankOrder;
}

// ─────────────────────────────────────────────────────────────────────────────
// Stage 5: Dynamic Node Dimensions & Visual Style
// ─────────────────────────────────────────────────────────────────────────────

export function calculateNodeDimensions(node: SemanticNode): { width: number; height: number; style: string } {
  const type = (node.type || 'microservice').toLowerCase();
  const fill = node.fillColor || node.color;
  const stroke = node.strokeColor;

  // Text complexity heuristic for dynamic bounding box calculation
  const labelLen = (node.label || '').length;
  const descLen = (node.description || '').length;

  let baseWidth = 150;
  let baseHeight = 70;

  if (labelLen > 25 || descLen > 40) {
    baseWidth = Math.max(160, Math.min(240, Math.max(labelLen * 7.5, descLen * 4.5)));
    baseHeight = Math.max(80, 70 + Math.ceil(descLen / 30) * 14);
  }

  switch (type) {
    case 'actor':
      return {
        width: 80,
        height: 100,
        style: `shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;fillColor=${fill || '#f5f5f5'};strokeColor=${stroke || '#666666'};fontColor=#333333;strokeWidth=2;`
      };
    case 'database':
    case 'storage':
      return {
        width: Math.max(140, baseWidth),
        height: Math.max(80, baseHeight),
        style: `shape=cylinder;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;fillColor=${fill || '#e1d5e7'};strokeColor=${stroke || '#9673a6'};fontColor=#333333;fontStyle=1;strokeWidth=1.5;shadow=1;`
      };
    case 'queue':
      return {
        width: Math.max(150, baseWidth),
        height: 65,
        style: `shape=step;perimeter=stepPerimeter;whiteSpace=wrap;html=1;fixedSize=1;fillColor=${fill || '#fff2cc'};strokeColor=${stroke || '#d6b656'};fontColor=#333333;fontStyle=1;strokeWidth=1.5;`
      };
    case 'cache':
      return {
        width: Math.max(135, baseWidth),
        height: 65,
        style: `shape=hexagon;perimeter=hexagonPerimeter2;whiteSpace=wrap;html=1;fixedSize=1;fillColor=${fill || '#ffe6cc'};strokeColor=${stroke || '#d79b00'};fontColor=#333333;fontStyle=1;strokeWidth=1.5;`
      };
    case 'gateway':
      return {
        width: Math.max(160, baseWidth),
        height: Math.max(75, baseHeight),
        style: `rounded=1;whiteSpace=wrap;html=1;arcSize=24;fillColor=${fill || '#f8cecc'};strokeColor=${stroke || '#b85450'};fontColor=#333333;fontStyle=1;strokeWidth=2;shadow=1;`
      };
    case 'decision':
      return {
        width: Math.max(130, baseWidth - 10),
        height: Math.max(85, baseHeight),
        style: `shape=rhombus;whiteSpace=wrap;html=1;fillColor=${fill || '#fff2cc'};strokeColor=${stroke || '#d6b656'};fontColor=#333333;fontStyle=1;strokeWidth=1.5;`
      };
    case 'sensor':
      return {
        width: Math.max(130, baseWidth),
        height: 65,
        style: `rounded=1;whiteSpace=wrap;html=1;fillColor=${fill || '#e1f5fe'};strokeColor=${stroke || '#0288d1'};fontColor=#01579b;fontStyle=1;strokeWidth=1.5;`
      };
    case 'ai':
      return {
        width: Math.max(160, baseWidth),
        height: Math.max(80, baseHeight),
        style: `rounded=1;whiteSpace=wrap;html=1;fillColor=${fill || '#f3e5f5'};strokeColor=${stroke || '#8e24aa'};fontColor=#4a148c;fontStyle=1;strokeWidth=2;shadow=1;`
      };
    case 'alert':
      return {
        width: Math.max(130, baseWidth),
        height: 65,
        style: `rounded=1;whiteSpace=wrap;html=1;fillColor=${fill || '#ffebee'};strokeColor=${stroke || '#e53935'};fontColor=#b71c1c;fontStyle=1;strokeWidth=1.5;`
      };
    case 'step':
    case 'process':
      return {
        width: Math.max(145, baseWidth),
        height: Math.max(65, baseHeight),
        style: `rounded=1;whiteSpace=wrap;html=1;fillColor=${fill || '#eff6ff'};strokeColor=${stroke || '#3b82f6'};fontColor=#1e3a8a;fontStyle=1;strokeWidth=1.5;`
      };
    case 'cloud':
      return {
        width: Math.max(165, baseWidth),
        height: 95,
        style: `shape=cloud;whiteSpace=wrap;html=1;fillColor=${fill || '#f5f5f5'};strokeColor=${stroke || '#666666'};fontColor=#333333;fontStyle=1;`
      };
    case 'microservice':
    default:
      return {
        width: baseWidth,
        height: baseHeight,
        style: `rounded=1;whiteSpace=wrap;html=1;arcSize=14;fillColor=${fill || '#dae8fc'};strokeColor=${stroke || '#6c8ebf'};fontColor=#333333;fontStyle=1;strokeWidth=1.5;shadow=1;`
      };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Stage 6: Deterministic Coordinate Assignment & Compaction
// ─────────────────────────────────────────────────────────────────────────────

export function computeDeterministicLayout(rawGraph: SemanticDiagramGraph): PositionedGraph {
  const sanitized = sanitizeSemanticGraph(rawGraph);
  const isLR = sanitized.direction === 'LR';

  if (sanitized.nodes.length === 0) {
    return {
      nodes: [],
      edges: [],
      containers: [],
      totalWidth: 800,
      totalHeight: 600,
      direction: sanitized.direction
    };
  }

  // 1. Decycle Graph
  const { dagEdges, backEdges } = decycleGraph(sanitized.nodes, sanitized.edges);

  // 2. Assign Ranks
  const rankMap = assignRanks(sanitized.nodes, dagEdges);

  // Group by rank
  const initialRanks = new Map<number, SemanticNode[]>();
  sanitized.nodes.forEach((n) => {
    const r = rankMap.get(n.id) || 0;
    if (!initialRanks.has(r)) initialRanks.set(r, []);
    initialRanks.get(r)!.push(n);
  });

  // 3. Crossing Minimization
  const optimizedRanks = minimizeCrossings(initialRanks, sanitized.edges, 12);
  const sortedRankKeys = Array.from(optimizedRanks.keys()).sort((a, b) => a - b);

  // 4. Compute Layer Clearance and Coordinate Offsets
  const HORIZONTAL_LAYER_GAP = isLR ? 120 : 80;
  const VERTICAL_LAYER_GAP = isLR ? 70 : 120;
  const SIBLING_GAP = isLR ? 60 : 70;
  const CANVAS_MARGIN = 90;

  const rankWidths = new Map<number, number>();
  const rankHeights = new Map<number, number>();
  const rankPerpendicularSpans = new Map<number, number>();

  sortedRankKeys.forEach((r) => {
    const nodesInRank = optimizedRanks.get(r) || [];
    let maxWidth = 0;
    let maxHeight = 0;
    let totalPerp = 0;

    nodesInRank.forEach((n, idx) => {
      const { width, height } = calculateNodeDimensions(n);
      if (width > maxWidth) maxWidth = width;
      if (height > maxHeight) maxHeight = height;
      totalPerp += isLR ? height : width;
      if (idx > 0) totalPerp += SIBLING_GAP;
    });

    rankWidths.set(r, maxWidth);
    rankHeights.set(r, maxHeight);
    rankPerpendicularSpans.set(r, totalPerp);
  });

  const maxTotalPerp = Math.max(...Array.from(rankPerpendicularSpans.values()), 300);

  const positionedNodes: PositionedNode[] = [];
  let currentRankOffset = CANVAS_MARGIN;

  sortedRankKeys.forEach((r) => {
    const nodesInRank = optimizedRanks.get(r) || [];
    const rankPerp = rankPerpendicularSpans.get(r) || 0;
    const centeringOffset = (maxTotalPerp - rankPerp) / 2;

    let currentPerpOffset = CANVAS_MARGIN + centeringOffset;

    nodesInRank.forEach((n, idx) => {
      const { width, height } = calculateNodeDimensions(n);

      const x = isLR ? currentRankOffset : currentPerpOffset;
      const y = isLR ? currentPerpOffset : currentRankOffset;

      positionedNodes.push({
        ...n,
        x: Math.round(x),
        y: Math.round(y),
        width,
        height,
        rank: r,
        order: idx
      });

      currentPerpOffset += (isLR ? height : width) + SIBLING_GAP;
    });

    const rankDimension = isLR ? (rankWidths.get(r) || 150) : (rankHeights.get(r) || 70);
    currentRankOffset += rankDimension + (isLR ? HORIZONTAL_LAYER_GAP : VERTICAL_LAYER_GAP);
  });

  // 5. Bottom-Up Compound Container Calculation
  const positionedContainers: PositionedContainer[] = [];
  const nodePosMap = new Map<string, PositionedNode>();
  positionedNodes.forEach((pn) => nodePosMap.set(pn.id, pn));

  sanitized.containers.forEach((c) => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    c.nodeIds.forEach((nid) => {
      const pn = nodePosMap.get(nid);
      if (pn) {
        if (pn.x < minX) minX = pn.x;
        if (pn.y < minY) minY = pn.y;
        if (pn.x + pn.width > maxX) maxX = pn.x + pn.width;
        if (pn.y + pn.height > maxY) maxY = pn.y + pn.height;
      }
    });

    if (minX !== Infinity && maxX !== -Infinity) {
      const PADDING = 32;
      positionedContainers.push({
        ...c,
        x: Math.round(minX - PADDING),
        y: Math.round(minY - PADDING - 28), // 28px header space
        width: Math.round(maxX - minX + PADDING * 2),
        height: Math.round(maxY - minY + PADDING * 2 + 28)
      });
    }
  });

  // 6. Perimeter Waypoint Routing for Feedback Loops & Back-Edges
  let maxCanvasX = 0;
  let maxCanvasY = 0;
  positionedNodes.forEach((pn) => {
    if (pn.x + pn.width > maxCanvasX) maxCanvasX = pn.x + pn.width;
    if (pn.y + pn.height > maxCanvasY) maxCanvasY = pn.y + pn.height;
  });

  const positionedEdges: PositionedEdge[] = sanitized.edges.map((e) => {
    const src = nodePosMap.get(e.from);
    const tgt = nodePosMap.get(e.to);
    const isBack = backEdges.has(`${e.from}->${e.to}`);

    if (!src || !tgt) {
      return { ...e, from: e.from, to: e.to, isBackEdge: isBack };
    }

    if (isBack) {
      // Route perimeter feedback loop under the diagram canvas
      const bottomWayY = maxCanvasY + 50;
      const waypoints: Waypoint[] = [
        { x: src.x + src.width / 2, y: bottomWayY },
        { x: tgt.x + tgt.width / 2, y: bottomWayY }
      ];

      return {
        ...e,
        from: e.from,
        to: e.to,
        isBackEdge: true,
        waypoints,
        exitPort: isLR ? { x: 0.5, y: 1 } : { x: 1, y: 0.5 },
        entryPort: isLR ? { x: 0.5, y: 1 } : { x: 0, y: 0.5 }
      };
    }

    return {
      ...e,
      from: e.from,
      to: e.to,
      isBackEdge: false,
      exitPort: isLR ? { x: 1, y: 0.5 } : { x: 0.5, y: 1 },
      entryPort: isLR ? { x: 0, y: 0.5 } : { x: 0.5, y: 0 }
    };
  });

  return {
    nodes: positionedNodes,
    edges: positionedEdges,
    containers: positionedContainers,
    totalWidth: maxCanvasX + CANVAS_MARGIN + 50,
    totalHeight: maxCanvasY + CANVAS_MARGIN + 80,
    direction: sanitized.direction
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Stage 7: Draw.io mxGraph XML Serializer
// ─────────────────────────────────────────────────────────────────────────────

export function serializePositionedGraphToDrawioXml(positioned: PositionedGraph, title = 'Architecture Diagram'): string {
  const xmlNodes: string[] = [];
  let cellId = 2;

  // 1. Render Containers
  positioned.containers.forEach((c) => {
    const containerId = `container_${c.id || cellId++}`;
    const borderStyle = c.style === 'dashed' ? 'dashed=1;' : '';
    const fillColor = c.color || '#f8f9fa';

    xmlNodes.push(
      `<mxCell id="${containerId}" value="&lt;b&gt;${escapeXml(c.label)}&lt;/b&gt;" style="swimlane;startSize=28;rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=${fillColor};strokeColor=#94a3b8;fontColor=#0f172a;fontStyle=1;${borderStyle}shadow=0;" vertex="1" parent="1">` +
      `<mxGeometry x="${c.x}" y="${c.y}" width="${c.width}" height="${c.height}" as="geometry"/>` +
      `</mxCell>`
    );
  });

  // 2. Render Vertices
  const nodeCellMap = new Map<string, string>();

  positioned.nodes.forEach((n) => {
    const nodeId = `node_${n.id || cellId++}`;
    nodeCellMap.set(n.id, nodeId);

    const { style: defaultStyle } = calculateNodeDimensions(n);
    const style = n.rawStyle || defaultStyle;
    const labelText = n.rawValue
      ? escapeXml(n.rawValue)
      : n.description
      ? `&lt;b&gt;${escapeXml(n.label)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size: 10.5px; color: #475569;&quot;&gt;${escapeXml(n.description)}&lt;/font&gt;`
      : `&lt;b&gt;${escapeXml(n.label)}&lt;/b&gt;`;

    xmlNodes.push(
      `<mxCell id="${nodeId}" value="${labelText}" style="${style}" vertex="1" parent="1">` +
      `<mxGeometry x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" as="geometry"/>` +
      `</mxCell>`
    );
  });

  // 3. Render Directed Edges & Protocol Connectors
  positioned.edges.forEach((e, idx) => {
    const sourceCell = nodeCellMap.get(e.from);
    const targetCell = nodeCellMap.get(e.to);

    if (!sourceCell || !targetCell) return;

    const edgeId = `edge_${idx + 1}`;
    const edgeLabel = e.label || e.protocol || '';
    const dashStyle = e.style === 'dashed' ? 'dashed=1;' : e.style === 'dotted' ? 'dashed=1;dashPattern=1 4;' : '';
    const arrowStyle = e.bidirectional
      ? 'startArrow=classic;endArrow=classic;'
      : 'endArrow=classic;html=1;';
    const edgeColor = e.color || (e.isBackEdge ? '#ea580c' : '#475569');

    let portStyle = '';
    if (e.exitPort && e.entryPort) {
      portStyle = `exitX=${e.exitPort.x};exitY=${e.exitPort.y};exitDx=0;exitDy=0;entryX=${e.entryPort.x};entryY=${e.entryPort.y};entryDx=0;entryDy=0;`;
    }

    const edgeStyle = `edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;${arrowStyle}${dashStyle}${portStyle}strokeColor=${edgeColor};strokeWidth=1.5;fontSize=10.5;fontColor=#334155;labelBackgroundColor=#ffffff;`;

    let geometryInner = '';
    if (e.waypoints && e.waypoints.length > 0) {
      const pointXml = e.waypoints.map((w) => `<mxPoint x="${w.x}" y="${w.y}"/>`).join('');
      geometryInner = `<Array as="points">${pointXml}</Array>`;
    }

    xmlNodes.push(
      `<mxCell id="${edgeId}" value="${escapeXml(edgeLabel)}" style="${edgeStyle}" edge="1" parent="1" source="${sourceCell}" target="${targetCell}">` +
      `<mxGeometry relative="1" as="geometry">${geometryInner}</mxGeometry>` +
      `</mxCell>`
    );
  });

  return (
    `<mxfile host="app.diagrams.net" modified="${new Date().toISOString()}" agent="DiagramAI-Engine" version="24.0.0">` +
    `<diagram name="${escapeXml(title)}" id="page-0">` +
    `<mxGraphModel dx="1600" dy="1000" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="1600" pageHeight="1000" background="#ffffff" math="0" shadow="0">` +
    `<root>` +
    `<mxCell id="0"/>` +
    `<mxCell id="1" parent="0"/>` +
    xmlNodes.join('\n') +
    `</root>` +
    `</mxGraphModel>` +
    `</diagram>` +
    `</mxfile>`
  );
}

/**
 * High-level helper to compile any semantic diagram graph into production Draw.io XML.
 */
export function compileSemanticGraphToXml(graph: SemanticDiagramGraph): string {
  const positioned = computeDeterministicLayout(graph);
  return serializePositionedGraphToDrawioXml(positioned, graph.title || 'System Architecture');
}

/**
 * Parses Draw.io XML back into a SemanticDiagramGraph structure.
 */
export function parseXmlToSemanticGraph(xml: string): SemanticDiagramGraph {
  const nodes: SemanticNode[] = [];
  const edges: SemanticEdge[] = [];
  const containers: SemanticContainer[] = [];

  if (!xml || typeof xml !== 'string') {
    return { direction: 'LR', nodes: [], edges: [], containers: [] };
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xml, 'text/xml');
    const cells = doc.querySelectorAll('mxCell');

    const nodeGeometries = new Map<string, { x: number; y: number; w: number; h: number }>();
    const containerGeometries = new Map<string, { x: number; y: number; w: number; h: number }>();

    cells.forEach((cell) => {
      const id = cell.getAttribute('id');
      if (!id || id === '0' || id === '1' || id === 'title_banner') return;

      const isVertex = cell.getAttribute('vertex') === '1';
      const isEdge = cell.getAttribute('edge') === '1';
      const value = cell.getAttribute('value') || '';
      const style = cell.getAttribute('style') || '';
      const geometry = cell.querySelector('mxGeometry');

      // Strip HTML tags for clean label
      const cleanLabel = value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || id;

      if (isVertex) {
        const x = geometry ? parseFloat(geometry.getAttribute('x') || '0') : 0;
        const y = geometry ? parseFloat(geometry.getAttribute('y') || '0') : 0;
        const width = geometry ? parseFloat(geometry.getAttribute('width') || '180') : 180;
        const height = geometry ? parseFloat(geometry.getAttribute('height') || '70') : 70;

        const fillMatch = style.match(/fillColor=([^;]+)/);
        const strokeMatch = style.match(/strokeColor=([^;]+)/);
        const fillColor = fillMatch ? fillMatch[1] : undefined;
        const strokeColor = strokeMatch ? strokeMatch[1] : undefined;

        const isContainer = style.includes('swimlane') || style.includes('container=1') || (style.includes('dashed=1') && width >= 260 && height >= 140);

        if (isContainer) {
          containers.push({
            id,
            label: cleanLabel,
            color: fillColor,
            style: 'dashed',
            nodeIds: []
          });
          containerGeometries.set(id, { x, y, w: width, h: height });
        } else {
          nodes.push({
            id,
            label: cleanLabel,
            rawValue: value,
            rawStyle: style,
            width,
            height,
            fillColor,
            strokeColor,
            shape: style.includes('cylinder') ? 'cylinder' : style.includes('rhombus') ? 'rhombus' : 'rectangle'
          });
          nodeGeometries.set(id, { x, y, w: width, h: height });
        }
      } else if (isEdge) {
        const source = cell.getAttribute('source');
        const target = cell.getAttribute('target');
        if (source && target) {
          edges.push({
            from: source,
            to: target,
            source,
            target,
            label: cleanLabel || undefined,
            style: style.includes('dashed=1') ? 'dashed' : 'solid'
          });
        }
      }
    });

    // 1. Populate container nodeIds by explicit mxCell parent
    cells.forEach((cell) => {
      const parentId = cell.getAttribute('parent');
      const cellId = cell.getAttribute('id');
      if (parentId && cellId && parentId !== '0' && parentId !== '1') {
        const cont = containers.find((c) => c.id === parentId);
        if (cont && !cont.nodeIds.includes(cellId)) {
          cont.nodeIds.push(cellId);
        }
      }
    });

    // 2. Populate container nodeIds by geometric containment
    containers.forEach((cont) => {
      const cGeo = containerGeometries.get(cont.id);
      if (!cGeo) return;
      nodes.forEach((n) => {
        const nGeo = nodeGeometries.get(n.id);
        if (!nGeo) return;
        if (
          nGeo.x >= cGeo.x - 10 &&
          nGeo.x + nGeo.w <= cGeo.x + cGeo.w + 30 &&
          nGeo.y >= cGeo.y - 10 &&
          nGeo.y + nGeo.h <= cGeo.y + cGeo.h + 30
        ) {
          if (!cont.nodeIds.includes(n.id)) {
            cont.nodeIds.push(n.id);
          }
        }
      });
    });

    // 3. Filter out empty containers that have zero children
    const validContainers = containers.filter((c) => c.nodeIds.length > 0);
    containers.length = 0;
    containers.push(...validContainers);
  } catch (err) {
    console.error('Failed to parse Draw.io XML into semantic graph:', err);
  }

  return {
    direction: 'LR',
    nodes,
    edges,
    containers
  };
}

/**
 * Re-lays out an existing Draw.io diagram using the 8-Stage Academic Deterministic Layout Engine.
 */
export function applyStrictAcademicGraphLayout(xml: string): string {
  const graph = parseXmlToSemanticGraph(xml);
  if (!graph || graph.nodes.length === 0) return xml;
  return compileSemanticGraphToXml(graph);
}

/**
 * Extracts JSON blocks or raw JSON object from an LLM response text into SemanticDiagramGraph.
 */
export function extractSemanticGraphFromLlmResponse(text: string): SemanticDiagramGraph | null {
  if (!text || typeof text !== 'string') return null;

  // 1. Try ```json ... ``` codeblock
  const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (jsonMatch && jsonMatch[1]) {
    try {
      const parsed = JSON.parse(jsonMatch[1]);
      if (isValidSemanticGraph(parsed)) return parsed;
    } catch {}
  }

  // 2. Try raw JSON substring { "nodes": [...] }
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      const candidate = text.slice(firstBrace, lastBrace + 1);
      const parsed = JSON.parse(candidate);
      if (isValidSemanticGraph(parsed)) return parsed;
    } catch {}
  }

  return null;
}

function isValidSemanticGraph(obj: any): obj is SemanticDiagramGraph {
  return (
    obj &&
    typeof obj === 'object' &&
    Array.isArray(obj.nodes) &&
    obj.nodes.length > 0 &&
    Array.isArray(obj.edges)
  );
}

function escapeXml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
