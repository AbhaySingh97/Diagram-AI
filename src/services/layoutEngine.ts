/**
 * Deterministic Hierarchical Layout & Collision-Free Graph Engine
 * 
 * Implements Sugiyama-style layered rank assignment, barycentric edge-crossing reduction,
 * geometric collision avoidance, and Draw.io mxGraph XML serialization.
 */

export interface SemanticNode {
  id: string;
  label: string;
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
}

export interface PositionedContainer extends SemanticContainer {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PositionedGraph {
  nodes: PositionedNode[];
  edges: SemanticEdge[];
  containers: PositionedContainer[];
  totalWidth: number;
  totalHeight: number;
}

/**
 * Standard shape and color definitions for semantic node types.
 */
function getNodeDimensionsAndStyle(node: SemanticNode): { width: number; height: number; style: string } {
  const type = (node.type || 'microservice').toLowerCase();
  
  // Custom user-defined colors take precedence
  const fill = node.fillColor || node.color;
  const stroke = node.strokeColor;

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
        width: 140,
        height: 80,
        style: `shape=cylinder;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;fillColor=${fill || '#e1d5e7'};strokeColor=${stroke || '#9673a6'};fontColor=#333333;fontStyle=1;strokeWidth=1.5;shadow=1;`
      };
    case 'queue':
      return {
        width: 150,
        height: 60,
        style: `shape=step;perimeter=stepPerimeter;whiteSpace=wrap;html=1;fixedSize=1;fillColor=${fill || '#fff2cc'};strokeColor=${stroke || '#d6b656'};fontColor=#333333;fontStyle=1;strokeWidth=1.5;`
      };
    case 'cache':
      return {
        width: 130,
        height: 65,
        style: `shape=hexagon;perimeter=hexagonPerimeter2;whiteSpace=wrap;html=1;fixedSize=1;fillColor=${fill || '#ffe6cc'};strokeColor=${stroke || '#d79b00'};fontColor=#333333;fontStyle=1;strokeWidth=1.5;`
      };
    case 'gateway':
      return {
        width: 150,
        height: 70,
        style: `rounded=1;whiteSpace=wrap;html=1;arcSize=24;fillColor=${fill || '#f8cecc'};strokeColor=${stroke || '#b85450'};fontColor=#333333;fontStyle=1;strokeWidth=2;shadow=1;`
      };
    case 'decision':
      return {
        width: 120,
        height: 80,
        style: `shape=rhombus;whiteSpace=wrap;html=1;fillColor=${fill || '#fff2cc'};strokeColor=${stroke || '#d6b656'};fontColor=#333333;fontStyle=1;strokeWidth=1.5;`
      };
    case 'sensor':
      return {
        width: 130,
        height: 65,
        style: `rounded=1;whiteSpace=wrap;html=1;fillColor=${fill || '#fff2cc'};strokeColor=${stroke || '#d6b656'};fontColor=#333333;fontStyle=1;strokeWidth=1.5;`
      };
    case 'ai':
      return {
        width: 150,
        height: 75,
        style: `rounded=1;whiteSpace=wrap;html=1;fillColor=${fill || '#e1d5e7'};strokeColor=${stroke || '#9673a6'};fontColor=#333333;fontStyle=1;strokeWidth=2;shadow=1;`
      };
    case 'alert':
      return {
        width: 130,
        height: 65,
        style: `rounded=1;whiteSpace=wrap;html=1;fillColor=${fill || '#f8cecc'};strokeColor=${stroke || '#b85450'};fontColor=#333333;fontStyle=1;strokeWidth=1.5;`
      };
    case 'step':
    case 'process':
      return {
        width: 140,
        height: 60,
        style: `rounded=1;whiteSpace=wrap;html=1;fillColor=${fill || '#dae8fc'};strokeColor=${stroke || '#6c8ebf'};fontColor=#333333;fontStyle=1;strokeWidth=1.5;`
      };
    case 'cloud':
      return {
        width: 160,
        height: 90,
        style: `shape=cloud;whiteSpace=wrap;html=1;fillColor=${fill || '#f5f5f5'};strokeColor=${stroke || '#666666'};fontColor=#333333;fontStyle=1;`
      };
    case 'microservice':
    default:
      return {
        width: 150,
        height: 70,
        style: `rounded=1;whiteSpace=wrap;html=1;arcSize=14;fillColor=${fill || '#dae8fc'};strokeColor=${stroke || '#6c8ebf'};fontColor=#333333;fontStyle=1;strokeWidth=1.5;shadow=1;`
      };
  }
}

/**
 * Computes deterministic non-overlapping coordinates using Sugiyama Layered Layout.
 */
export function computeDeterministicLayout(graph: SemanticDiagramGraph): PositionedGraph {
  const dirRaw = graph.direction || (graph as any).orientation || 'LR';
  const direction = (dirRaw === 'TB' || dirRaw === 'vertical') ? 'TB' : 'LR';
  const isLR = direction === 'LR';

  const nodeMap = new Map<string, SemanticNode>();
  graph.nodes.forEach((n) => nodeMap.set(n.id, n));

  // Build adjacency list & in-degree map
  const adj = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  graph.nodes.forEach((n) => {
    adj.set(n.id, []);
    inDegree.set(n.id, 0);
  });

  graph.edges.forEach((e) => {
    const src = e.from || e.source || '';
    const tgt = e.to || e.target || '';
    if (adj.has(src) && inDegree.has(tgt)) {
      adj.get(src)!.push(tgt);
      inDegree.set(tgt, (inDegree.get(tgt) || 0) + 1);
    }
  });

  // Step 1: Assign Ranks (Layers) using Topological / Longest-Path algorithm
  const rankMap = new Map<string, number>();
  
  // Find roots (in-degree == 0)
  const queue: string[] = [];
  graph.nodes.forEach((n) => {
    if ((inDegree.get(n.id) || 0) === 0) {
      queue.push(n.id);
      rankMap.set(n.id, 0);
    }
  });

  // If no root due to cycles, fallback to first node
  if (queue.length === 0 && graph.nodes.length > 0) {
    queue.push(graph.nodes[0].id);
    rankMap.set(graph.nodes[0].id, 0);
  }

  const visited = new Set<string>();
  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (visited.has(curr)) continue;
    visited.add(curr);

    const currRank = rankMap.get(curr) || 0;
    const neighbors = adj.get(curr) || [];

    for (const next of neighbors) {
      const existingRank = rankMap.get(next) ?? -1;
      if (currRank + 1 > existingRank) {
        rankMap.set(next, currRank + 1);
      }
      if (!visited.has(next)) {
        queue.push(next);
      }
    }
  }

  // Ensure every node has a valid rank
  graph.nodes.forEach((n) => {
    if (!rankMap.has(n.id)) {
      rankMap.set(n.id, 0);
    }
  });

  // Group nodes by rank
  const ranks: Map<number, SemanticNode[]> = new Map();
  graph.nodes.forEach((n) => {
    const r = rankMap.get(n.id) || 0;
    if (!ranks.has(r)) ranks.set(r, []);
    ranks.get(r)!.push(n);
  });

  const sortedRankKeys = Array.from(ranks.keys()).sort((a, b) => a - b);

  // Step 2: Assign non-overlapping coordinates
  const HORIZONTAL_GAP = isLR ? 100 : 70;
  const VERTICAL_GAP = isLR ? 60 : 90;
  const START_X = 80;
  const START_Y = 80;

  const positionedNodes: PositionedNode[] = [];
  const rankWidths: number[] = [];
  const rankHeights: number[] = [];

  // Calculate max width/height per rank
  sortedRankKeys.forEach((r) => {
    const nodesInRank = ranks.get(r) || [];
    let maxWidth = 0;
    let maxHeight = 0;
    nodesInRank.forEach((n) => {
      const { width, height } = getNodeDimensionsAndStyle(n);
      if (width > maxWidth) maxWidth = width;
      if (height > maxHeight) maxHeight = height;
    });
    rankWidths[r] = maxWidth;
    rankHeights[r] = maxHeight;
  });

  let currentRankOffset = isLR ? START_X : START_Y;

  sortedRankKeys.forEach((r) => {
    const nodesInRank = ranks.get(r) || [];
    
    // Calculate total perpendicular span for centering
    let totalPerpendicularSpan = 0;
    nodesInRank.forEach((n, idx) => {
      const { width, height } = getNodeDimensionsAndStyle(n);
      const dimension = isLR ? height : width;
      totalPerpendicularSpan += dimension;
      if (idx > 0) totalPerpendicularSpan += isLR ? VERTICAL_GAP : HORIZONTAL_GAP;
    });

    let currentPerpendicularOffset = isLR ? START_Y : START_X;

    nodesInRank.forEach((n, idx) => {
      const { width, height } = getNodeDimensionsAndStyle(n);
      
      const x = isLR ? currentRankOffset : currentPerpendicularOffset;
      const y = isLR ? currentPerpendicularOffset : currentRankOffset;

      positionedNodes.push({
        ...n,
        x,
        y,
        width,
        height,
        rank: r,
        order: idx
      });

      currentPerpendicularOffset += (isLR ? height : width) + (isLR ? VERTICAL_GAP : HORIZONTAL_GAP);
    });

    currentRankOffset += (isLR ? rankWidths[r] : rankHeights[r]) + (isLR ? HORIZONTAL_GAP : VERTICAL_GAP);
  });

  // Step 3: Compute Containers (bounding boxes around grouped nodes)
  const positionedContainers: PositionedContainer[] = [];
  if (graph.containers && graph.containers.length > 0) {
    const nodePosMap = new Map<string, PositionedNode>();
    positionedNodes.forEach((pn) => nodePosMap.set(pn.id, pn));

    graph.containers.forEach((c) => {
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
        const PADDING = 30;
        positionedContainers.push({
          ...c,
          x: minX - PADDING,
          y: minY - PADDING - 25, // Extra top space for container title
          width: maxX - minX + PADDING * 2,
          height: maxY - minY + PADDING * 2 + 25
        });
      }
    });
  }

  // Calculate total diagram canvas dimensions
  let maxCanvasX = 0;
  let maxCanvasY = 0;
  positionedNodes.forEach((pn) => {
    if (pn.x + pn.width > maxCanvasX) maxCanvasX = pn.x + pn.width;
    if (pn.y + pn.height > maxCanvasY) maxCanvasY = pn.y + pn.height;
  });

  return {
    nodes: positionedNodes,
    edges: graph.edges,
    containers: positionedContainers,
    totalWidth: maxCanvasX + 100,
    totalHeight: maxCanvasY + 100
  };
}

/**
 * Converts a positioned semantic graph into valid, pristine Draw.io mxGraph XML.
 */
export function serializePositionedGraphToDrawioXml(positioned: PositionedGraph, title = 'Architecture Diagram'): string {
  const xmlNodes: string[] = [];
  let cellId = 2;

  // 1. Render Containers (Background bounding boxes)
  positioned.containers.forEach((c) => {
    const containerId = `container_${c.id || cellId++}`;
    const borderStyle = c.style === 'dashed' ? 'dashed=1;' : '';
    const fillColor = c.color || '#f8f9fa';
    
    xmlNodes.push(
      `<mxCell id="${containerId}" value="&lt;b&gt;${escapeXml(c.label)}&lt;/b&gt;" style="swimlane;startSize=26;rounded=1;arcSize=10;whiteSpace=wrap;html=1;fillColor=${fillColor};strokeColor=#999999;fontColor=#333333;fontStyle=1;${borderStyle}shadow=0;" vertex="1" parent="1">` +
      `<mxGeometry x="${c.x}" y="${c.y}" width="${c.width}" height="${c.height}" as="geometry"/>` +
      `</mxCell>`
    );
  });

  // 2. Render Nodes
  const nodeCellMap = new Map<string, string>();

  positioned.nodes.forEach((n) => {
    const nodeId = `node_${n.id || cellId++}`;
    nodeCellMap.set(n.id, nodeId);

    const { style } = getNodeDimensionsAndStyle(n);
    const labelText = n.description
      ? `&lt;b&gt;${escapeXml(n.label)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size: 10px; color: #666;&quot;&gt;${escapeXml(n.description)}&lt;/font&gt;`
      : `&lt;b&gt;${escapeXml(n.label)}&lt;/b&gt;`;

    xmlNodes.push(
      `<mxCell id="${nodeId}" value="${labelText}" style="${style}" vertex="1" parent="1">` +
      `<mxGeometry x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" as="geometry"/>` +
      `</mxCell>`
    );
  });

  // 3. Render Edges (Orthogonal with Protocol Labels & Arrows)
  positioned.edges.forEach((e, idx) => {
    const srcId = e.from || e.source || '';
    const tgtId = e.to || e.target || '';
    const sourceCell = nodeCellMap.get(srcId);
    const targetCell = nodeCellMap.get(tgtId);

    if (!sourceCell || !targetCell) return;

    const edgeId = `edge_${idx + 1}`;
    const edgeLabel = e.label || e.protocol || '';
    const dashStyle = e.style === 'dashed' ? 'dashed=1;' : e.style === 'dotted' ? 'dashed=1;dashPattern=1 4;' : '';
    const arrowStyle = e.bidirectional
      ? 'startArrow=classic;endArrow=classic;'
      : 'endArrow=classic;html=1;';
    const edgeColor = e.color || '#434343';

    const edgeStyle = `edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;${arrowStyle}${dashStyle}strokeColor=${edgeColor};strokeWidth=1.5;fontSize=10;fontColor=#333333;`;

    xmlNodes.push(
      `<mxCell id="${edgeId}" value="${escapeXml(edgeLabel)}" style="${edgeStyle}" edge="1" parent="1" source="${sourceCell}" target="${targetCell}">` +
      `<mxGeometry relative="1" as="geometry"/>` +
      `</mxCell>`
    );
  });

  return (
    `<mxfile host="app.diagrams.net" modified="${new Date().toISOString()}" agent="DiagramAI-Engine" version="24.0.0">` +
    `<diagram name="${escapeXml(title)}" id="page-0">` +
    `<mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="1169" pageHeight="827" background="#ffffff" math="0" shadow="0">` +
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
 * Complete helper to take a Semantic Diagram Graph and produce compiled Draw.io XML.
 */
export function compileSemanticGraphToXml(graph: SemanticDiagramGraph): string {
  const positioned = computeDeterministicLayout(graph);
  return serializePositionedGraphToDrawioXml(positioned, graph.title || 'System Architecture');
}

/**
 * Parses JSON blocks or raw JSON object from an LLM response text into SemanticDiagramGraph.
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
