import { layoutSemanticGraphWithElk } from './elkLayoutEngine';
import {
  serializePositionedGraphToDrawioXml,
  type SemanticDiagramGraph,
  type SemanticNode,
  type SemanticEdge,
  type SemanticContainer,
  type PositionedGraph
} from './layoutEngine';

/**
 * Converts a Mermaid text diagram into Draw.io XML using ELK precision layout.
 */
export async function convertMermaidToDrawioXml(mermaidText: string): Promise<{
  xml: string;
  graph: PositionedGraph;
  success: boolean;
  error?: string;
}> {
  try {
    const rawGraph = parseMermaidSyntax(mermaidText);
    if (!rawGraph || rawGraph.nodes.length === 0) {
      return {
        xml: '',
        graph: { direction: 'TB', nodes: [], edges: [], containers: [], totalWidth: 800, totalHeight: 600 },
        success: false,
        error: 'No valid nodes or edges detected in the Mermaid diagram.'
      };
    }

    const laidOutGraph = await layoutSemanticGraphWithElk(rawGraph, {
      direction: rawGraph.direction === 'LR' ? 'RIGHT' : 'DOWN',
      algorithm: 'layered'
    });

    const xml = serializePositionedGraphToDrawioXml(laidOutGraph, rawGraph.title || 'Mermaid Architecture');
    return { xml, graph: laidOutGraph, success: true };
  } catch (err: any) {
    console.error('Mermaid conversion error:', err);
    return {
      xml: '',
      graph: { direction: 'TB', nodes: [], edges: [], containers: [], totalWidth: 800, totalHeight: 600 },
      success: false,
      error: err?.message || 'Failed to convert Mermaid diagram'
    };
  }
}

/**
 * Parses Mermaid flowchart/graph text into SemanticDiagramGraph.
 */
export function parseMermaidSyntax(rawText: string): SemanticDiagramGraph {
  const lines = rawText.split(/\r?\n/);
  let direction: 'TB' | 'LR' = 'TB';

  const nodeMap = new Map<string, SemanticNode>();
  const nodeContainerMap = new Map<string, string>();
  const edges: SemanticEdge[] = [];
  const containers: SemanticContainer[] = [];
  let currentContainerId: string | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('%%')) continue; // Skip comments and empty lines

    // Check diagram declaration: graph TD, flowchart LR, etc.
    const headerMatch = line.match(/^(?:graph|flowchart)\s+(TB|TD|LR|RL|BT)/i);
    if (headerMatch) {
      const dirStr = headerMatch[1].toUpperCase();
      direction = dirStr === 'LR' || dirStr === 'RL' ? 'LR' : 'TB';
      continue;
    }

    // Subgraph detection
    const subgraphMatch = line.match(/^subgraph\s+([A-Za-z0-9_\-]+)(?:\s*\[(.*?)\])?/i);
    if (subgraphMatch) {
      const sgId = subgraphMatch[1];
      const sgLabel = subgraphMatch[2] ? cleanQuotes(subgraphMatch[2]) : sgId;
      currentContainerId = sgId;
      containers.push({
        id: sgId,
        label: sgLabel,
        nodeIds: []
      });
      continue;
    }

    if (line.match(/^end\b/i)) {
      currentContainerId = null;
      continue;
    }

    // Parse connections/edges on this line
    const edgeTokens = extractEdgesFromLine(line, currentContainerId, nodeMap, nodeContainerMap);
    if (edgeTokens.length > 0) {
      edges.push(...edgeTokens);
      continue;
    }

    // Standalone node definitions: e.g. A[Label], B[(Database)]
    const standaloneNode = parseSingleNode(line);
    if (standaloneNode) {
      if (!nodeMap.has(standaloneNode.id)) {
        nodeMap.set(standaloneNode.id, standaloneNode);
      } else {
        const existing = nodeMap.get(standaloneNode.id)!;
        existing.label = standaloneNode.label || existing.label;
        existing.shape = standaloneNode.shape || existing.shape;
      }
      if (currentContainerId) {
        nodeContainerMap.set(standaloneNode.id, currentContainerId);
      }
    }
  }

  // Assign nodes to containers
  const nodes = Array.from(nodeMap.values());
  containers.forEach(c => {
    c.nodeIds = nodes.filter(n => nodeContainerMap.get(n.id) === c.id).map(n => n.id);
  });

  return {
    direction,
    nodes,
    edges,
    containers
  };
}

function cleanQuotes(str: string): string {
  let s = str.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

/**
 * Extracts connected nodes and edges from a Mermaid line.
 */
function extractEdgesFromLine(
  line: string,
  containerId: string | null,
  nodeMap: Map<string, SemanticNode>,
  nodeContainerMap: Map<string, string>
): SemanticEdge[] {
  const resultEdges: SemanticEdge[] = [];

  // Match edge patterns: -->, ---, -.->, ==>, -- text -->, -->|text|
  const edgeRegex = /(\S+?)\s*(-->|---|-.->|==>|--\s*(.*?)\s*-->|-->\|(.*?)\|)\s*(\S.*)/;
  const match = line.match(edgeRegex);
  if (!match) return [];

  const leftPart = match[1];
  const edgeOp = match[2];
  const labelFromHyphens = match[3];
  const labelFromPipes = match[4];
  const rightPart = match[5];

  const edgeLabel = (labelFromHyphens || labelFromPipes || '').trim();
  const isDashed = edgeOp.includes('-.');

  // Parse left and right nodes
  const leftNode = parseNodeOrId(leftPart);
  const rightNode = parseNodeOrId(rightPart);

  if (leftNode) {
    if (!nodeMap.has(leftNode.id)) nodeMap.set(leftNode.id, leftNode);
    else if (leftNode.label) nodeMap.get(leftNode.id)!.label = leftNode.label;
    if (containerId) nodeContainerMap.set(leftNode.id, containerId);
  }

  if (rightNode) {
    if (!nodeMap.has(rightNode.id)) nodeMap.set(rightNode.id, rightNode);
    else if (rightNode.label) nodeMap.get(rightNode.id)!.label = rightNode.label;
    if (containerId) nodeContainerMap.set(rightNode.id, containerId);
  }

  if (leftNode && rightNode) {
    resultEdges.push({
      from: leftNode.id,
      to: rightNode.id,
      source: leftNode.id,
      target: rightNode.id,
      label: edgeLabel || undefined,
      style: isDashed ? 'dashed' : 'solid',
      isBackEdge: false
    });
  }

  return resultEdges;
}

function parseNodeOrId(token: string): SemanticNode | null {
  const t = token.trim();
  const parsed = parseSingleNode(t);
  if (parsed) return parsed;

  // Simple identifier e.g. A
  const idMatch = t.match(/^([A-Za-z0-9_\-]+)$/);
  if (idMatch) {
    return {
      id: idMatch[1],
      label: idMatch[1],
      shape: 'process',
      width: 180,
      height: 70
    };
  }
  return null;
}

function parseSingleNode(text: string): SemanticNode | null {
  const t = text.trim();

  // Cylinder: ID[(Database)]
  let m = t.match(/^([A-Za-z0-9_\-]+)\[\((.*?)\)\]/);
  if (m) {
    return {
      id: m[1],
      label: cleanQuotes(m[2]),
      shape: 'cylinder',
      type: 'database',
      width: 160,
      height: 80
    };
  }

  // Diamond / Decision: ID{Decision}
  m = t.match(/^([A-Za-z0-9_\-]+)\{(.*?)\}/);
  if (m) {
    return {
      id: m[1],
      label: cleanQuotes(m[2]),
      shape: 'rhombus',
      type: 'decision',
      width: 160,
      height: 90
    };
  }

  // Stadium / Terminal: ID([Start / End])
  m = t.match(/^([A-Za-z0-9_\-]+)\(\[(.*?)\]\)/);
  if (m) {
    return {
      id: m[1],
      label: cleanQuotes(m[2]),
      shape: 'step',
      type: 'step',
      width: 160,
      height: 60
    };
  }

  // Circle: ID((Circle))
  m = t.match(/^([A-Za-z0-9_\-]+)\(\((.*?)\)\)/);
  if (m) {
    return {
      id: m[1],
      label: cleanQuotes(m[2]),
      shape: 'circle',
      width: 90,
      height: 90
    };
  }

  // Rounded Box: ID(Rounded)
  m = t.match(/^([A-Za-z0-9_\-]+)\((.*?)\)/);
  if (m) {
    return {
      id: m[1],
      label: cleanQuotes(m[2]),
      shape: 'rounded',
      width: 180,
      height: 70
    };
  }

  // Rectangle: ID[Rectangle]
  m = t.match(/^([A-Za-z0-9_\-]+)\[(.*?)\]/);
  if (m) {
    return {
      id: m[1],
      label: cleanQuotes(m[2]),
      shape: 'process',
      width: 180,
      height: 70
    };
  }

  return null;
}
