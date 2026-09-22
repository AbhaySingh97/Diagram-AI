import { layoutSemanticGraphWithElk } from './elkLayoutEngine';
import {
  serializePositionedGraphToDrawioXml,
  type SemanticDiagramGraph,
  type SemanticNode,
  type SemanticEdge,
  type SemanticContainer,
  type PositionedGraph
} from './layoutEngine';

export type DiagramTextFormat = 'mermaid' | 'plantuml' | 'graphviz' | 'auto';

/**
 * Detects whether a string is Mermaid, PlantUML, or Graphviz DOT syntax.
 */
export function detectDiagramTextFormat(rawText: string): 'mermaid' | 'plantuml' | 'graphviz' {
  const text = rawText.trim();
  if (text.includes('@startuml') || text.includes('@enduml') || /\b(component|database|package|actor|interface|cloud|boundary)\b/i.test(text)) {
    return 'plantuml';
  }
  if (/\b(digraph|strict digraph|graph)\s+[A-Za-z0-9_]*\s*\{/i.test(text) || text.includes('->') && text.includes('[')) {
    return 'graphviz';
  }
  return 'mermaid';
}

/**
 * Converts universal diagram text (Mermaid, PlantUML, Graphviz DOT) into Draw.io XML using ELK precision layout.
 */
export async function convertUniversalTextToDrawioXml(
  rawText: string,
  preferredFormat: DiagramTextFormat = 'auto'
): Promise<{
  xml: string;
  graph: PositionedGraph;
  format: 'mermaid' | 'plantuml' | 'graphviz';
  success: boolean;
  error?: string;
}> {
  const detectedFormat = preferredFormat === 'auto' ? detectDiagramTextFormat(rawText) : (preferredFormat as any);

  try {
    let rawGraph: SemanticDiagramGraph;
    switch (detectedFormat) {
      case 'plantuml':
        rawGraph = parsePlantUmlSyntax(rawText);
        break;
      case 'graphviz':
        rawGraph = parseGraphvizDotSyntax(rawText);
        break;
      case 'mermaid':
      default:
        rawGraph = parseMermaidSyntax(rawText);
        break;
    }

    if (!rawGraph || rawGraph.nodes.length === 0) {
      return {
        xml: '',
        graph: { direction: 'TB', nodes: [], edges: [], containers: [], totalWidth: 800, totalHeight: 600 },
        format: detectedFormat,
        success: false,
        error: `No valid nodes or connections detected in the ${detectedFormat.toUpperCase()} input.`
      };
    }

    const laidOutGraph = await layoutSemanticGraphWithElk(rawGraph, {
      direction: rawGraph.direction === 'LR' ? 'RIGHT' : 'DOWN',
      algorithm: 'layered'
    });

    const xml = serializePositionedGraphToDrawioXml(laidOutGraph, rawGraph.title || `${detectedFormat.toUpperCase()} Architecture`);
    return { xml, graph: laidOutGraph, format: detectedFormat, success: true };
  } catch (err: any) {
    console.error('Universal text conversion error:', err);
    return {
      xml: '',
      graph: { direction: 'TB', nodes: [], edges: [], containers: [], totalWidth: 800, totalHeight: 600 },
      format: detectedFormat,
      success: false,
      error: err?.message || `Failed to convert ${detectedFormat} diagram`
    };
  }
}

/**
 * Backwards-compatible alias for Mermaid conversion.
 */
export const convertMermaidToDrawioXml = convertUniversalTextToDrawioXml;

/**
 * Parses PlantUML syntax into SemanticDiagramGraph.
 */
export function parsePlantUmlSyntax(rawText: string): SemanticDiagramGraph {
  const lines = rawText.split(/\r?\n/);
  let direction: 'TB' | 'LR' = 'TB';

  const nodeMap = new Map<string, SemanticNode>();
  const nodeContainerMap = new Map<string, string>();
  const edges: SemanticEdge[] = [];
  const containers: SemanticContainer[] = [];
  let currentContainerId: string | null = null;

  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line || line.startsWith("'") || line.startsWith('/\'') || line.startsWith('@start') || line.startsWith('@end')) {
      continue;
    }

    // Direction directive
    if (/left to right direction/i.test(line)) {
      direction = 'LR';
      continue;
    }
    if (/top to bottom direction/i.test(line)) {
      direction = 'TB';
      continue;
    }

    // Package / Container / Rectangle
    const pkgMatch = line.match(/^(?:package|rectangle|node|cloud|folder|frame)\s+"?([^"{]+)"?(?:\s+as\s+([A-Za-z0-9_]+))?\s*\{/i);
    if (pkgMatch) {
      const label = pkgMatch[1].trim();
      const id = pkgMatch[2] ? pkgMatch[2].trim() : label.replace(/\s+/g, '_');
      currentContainerId = id;
      containers.push({
        id,
        label,
        nodeIds: []
      });
      continue;
    }

    if (line === '}' || line.startsWith('}')) {
      currentContainerId = null;
      continue;
    }

    // Explicit shape definitions:
    // database "PostgreSQL" as db
    // queue "Kafka" as mq
    // [Frontend Web] as web
    // actor User as usr
    const explicitNodeMatch = line.match(/^(database|queue|actor|interface|cloud|component|node|rectangle)\s+"?([^"]+?)"?(?:\s+as\s+([A-Za-z0-9_]+))?$/i);
    if (explicitNodeMatch) {
      const kind = explicitNodeMatch[1].toLowerCase();
      const label = explicitNodeMatch[2].trim();
      const id = explicitNodeMatch[3] ? explicitNodeMatch[3].trim() : label.replace(/\s+/g, '_');

      const shapeMap: Record<string, string> = {
        database: 'cylinder',
        queue: 'step',
        actor: 'circle',
        interface: 'circle',
        cloud: 'cloud',
        component: 'process',
        rectangle: 'process',
        node: 'process'
      };

      nodeMap.set(id, {
        id,
        label,
        shape: shapeMap[kind] || 'process',
        width: kind === 'actor' || kind === 'interface' ? 90 : 180,
        height: kind === 'actor' || kind === 'interface' ? 90 : 70
      });

      if (currentContainerId) nodeContainerMap.set(id, currentContainerId);
      continue;
    }

    // Bracketed components: [Component Name] as compId
    const bracketMatch = line.match(/^\[([^\]]+)\](?:\s+as\s+([A-Za-z0-9_]+))?$/i);
    if (bracketMatch) {
      const label = bracketMatch[1].trim();
      const id = bracketMatch[2] ? bracketMatch[2].trim() : label.replace(/\s+/g, '_');
      nodeMap.set(id, {
        id,
        label,
        shape: 'process',
        width: 180,
        height: 70
      });
      if (currentContainerId) nodeContainerMap.set(id, currentContainerId);
      continue;
    }

    // PlantUML Arrow connections:
    // A --> B : label
    // [A] ..> [B] : label
    // db <-[#blue]-> cache : data
    const pumlEdgeMatch = line.match(/^(\[?[^\]:\s\-.<>]+\]?)\s*(<?[-.]{1,4}>?)\s*(\[?[^\]:\s\-.<>]+\]?)(?:\s*:\s*(.*))?$/);
    if (pumlEdgeMatch) {
      const fromRaw = pumlEdgeMatch[1].replace(/[\[\]"]/g, '').trim();
      const arrow = pumlEdgeMatch[2];
      const toRaw = pumlEdgeMatch[3].replace(/[\[\]"]/g, '').trim();
      const label = pumlEdgeMatch[4] ? pumlEdgeMatch[4].trim() : undefined;

      const fromId = fromRaw.replace(/\s+/g, '_');
      const toId = toRaw.replace(/\s+/g, '_');

      if (!nodeMap.has(fromId)) {
        nodeMap.set(fromId, { id: fromId, label: fromRaw, shape: 'process', width: 180, height: 70 });
        if (currentContainerId) nodeContainerMap.set(fromId, currentContainerId);
      }
      if (!nodeMap.has(toId)) {
        nodeMap.set(toId, { id: toId, label: toRaw, shape: 'process', width: 180, height: 70 });
        if (currentContainerId) nodeContainerMap.set(toId, currentContainerId);
      }

      const isDotted = arrow.includes('.');
      const isBidirectional = arrow.startsWith('<') && arrow.endsWith('>');

      edges.push({
        from: fromId,
        to: toId,
        source: fromId,
        target: toId,
        label,
        style: isDotted ? 'dashed' : 'solid',
        bidirectional: isBidirectional,
        isBackEdge: false
      });
    }
  }

  const nodes = Array.from(nodeMap.values());
  containers.forEach(c => {
    c.nodeIds = nodes.filter(n => nodeContainerMap.get(n.id) === c.id).map(n => n.id);
  });

  return { direction, nodes, edges, containers };
}

/**
 * Parses Graphviz DOT syntax into SemanticDiagramGraph.
 */
export function parseGraphvizDotSyntax(rawText: string): SemanticDiagramGraph {
  let direction: 'TB' | 'LR' = 'TB';
  const nodeMap = new Map<string, SemanticNode>();
  const nodeContainerMap = new Map<string, string>();
  const edges: SemanticEdge[] = [];
  const containers: SemanticContainer[] = [];

  const lines = rawText.split(/\r?\n/);
  let currentContainerId: string | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('//') || line.startsWith('#') || line.startsWith('/*')) continue;

    // Rankdir directive
    if (/rankdir\s*=\s*["']?LR["']?/i.test(line)) {
      direction = 'LR';
      continue;
    }
    if (/rankdir\s*=\s*["']?TB["']?/i.test(line)) {
      direction = 'TB';
      continue;
    }

    // Subgraph / cluster
    const clusterMatch = line.match(/^subgraph\s+(cluster_[A-Za-z0-9_]+|[A-Za-z0-9_]+)\s*\{/i);
    if (clusterMatch) {
      const id = clusterMatch[1];
      currentContainerId = id;
      containers.push({
        id,
        label: id.replace(/^cluster_/i, '').replace(/_/g, ' '),
        nodeIds: []
      });
      continue;
    }

    if (line === '}' || line.startsWith('}')) {
      currentContainerId = null;
      continue;
    }

    // Cluster label: label = "My Cluster";
    if (currentContainerId && /label\s*=\s*"([^"]+)"/i.test(line)) {
      const lMatch = line.match(/label\s*=\s*"([^"]+)"/i);
      if (lMatch) {
        const cont = containers.find(c => c.id === currentContainerId);
        if (cont) cont.label = lMatch[1];
      }
      continue;
    }

    // Graphviz Edge: "Node A" -> "Node B" [label="...", style="dashed"];
    const dotEdgeMatch = line.match(/^"?([^"\[\->]+)"?\s*(?:->|--)\s*"?([^"\[\->]+)"?(?:\s*\[(.*?)\])?/);
    if (dotEdgeMatch) {
      const fromRaw = dotEdgeMatch[1].trim();
      const toRaw = dotEdgeMatch[2].trim();
      const attrStr = dotEdgeMatch[3] || '';

      const fromId = fromRaw.replace(/\s+/g, '_');
      const toId = toRaw.replace(/\s+/g, '_');

      const labelMatch = attrStr.match(/label\s*=\s*"([^"]*)"/i) || attrStr.match(/label\s*=\s*([A-Za-z0-9_]+)/i);
      const label = labelMatch ? labelMatch[1] : undefined;
      const isDashed = attrStr.includes('dashed') || attrStr.includes('dotted');

      if (!nodeMap.has(fromId)) {
        nodeMap.set(fromId, { id: fromId, label: fromRaw, shape: 'process', width: 180, height: 70 });
        if (currentContainerId) nodeContainerMap.set(fromId, currentContainerId);
      }
      if (!nodeMap.has(toId)) {
        nodeMap.set(toId, { id: toId, label: toRaw, shape: 'process', width: 180, height: 70 });
        if (currentContainerId) nodeContainerMap.set(toId, currentContainerId);
      }

      edges.push({
        from: fromId,
        to: toId,
        source: fromId,
        target: toId,
        label,
        style: isDashed ? 'dashed' : 'solid',
        isBackEdge: false
      });
      continue;
    }

    // Graphviz Node: "Node A" [label="Custom Label", shape=cylinder];
    const dotNodeMatch = line.match(/^"?([^"\[\s]+)"?\s*\[(.*?)\]/);
    if (dotNodeMatch) {
      const idRaw = dotNodeMatch[1].trim();
      const attrStr = dotNodeMatch[2] || '';
      const id = idRaw.replace(/\s+/g, '_');

      const labelMatch = attrStr.match(/label\s*=\s*"([^"]*)"/i) || attrStr.match(/label\s*=\s*([A-Za-z0-9_]+)/i);
      const label = labelMatch ? labelMatch[1] : idRaw;

      const shapeMatch = attrStr.match(/shape\s*=\s*"?(cylinder|box|diamond|ellipse|circle|database|folder)"?/i);
      const shapeRaw = shapeMatch ? shapeMatch[1].toLowerCase() : 'box';

      const shapeMap: Record<string, string> = {
        cylinder: 'cylinder',
        database: 'cylinder',
        diamond: 'rhombus',
        circle: 'circle',
        ellipse: 'circle',
        box: 'process'
      };

      nodeMap.set(id, {
        id,
        label,
        shape: shapeMap[shapeRaw] || 'process',
        width: shapeRaw === 'circle' ? 90 : 180,
        height: shapeRaw === 'circle' ? 90 : 70
      });
      if (currentContainerId) nodeContainerMap.set(id, currentContainerId);
    }
  }

  const nodes = Array.from(nodeMap.values());
  containers.forEach(c => {
    c.nodeIds = nodes.filter(n => nodeContainerMap.get(n.id) === c.id).map(n => n.id);
  });

  return { direction, nodes, edges, containers };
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
    if (!line || line.startsWith('%%')) continue;

    const headerMatch = line.match(/^(?:graph|flowchart)\s+(TB|TD|LR|RL|BT)/i);
    if (headerMatch) {
      const dirStr = headerMatch[1].toUpperCase();
      direction = dirStr === 'LR' || dirStr === 'RL' ? 'LR' : 'TB';
      continue;
    }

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

    const edgeTokens = extractEdgesFromLine(line, currentContainerId, nodeMap, nodeContainerMap);
    if (edgeTokens.length > 0) {
      edges.push(...edgeTokens);
      continue;
    }

    const standaloneNode = parseSingleMermaidNode(line);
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

function extractEdgesFromLine(
  line: string,
  containerId: string | null,
  nodeMap: Map<string, SemanticNode>,
  nodeContainerMap: Map<string, string>
): SemanticEdge[] {
  const resultEdges: SemanticEdge[] = [];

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
  const parsed = parseSingleMermaidNode(t);
  if (parsed) return parsed;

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

function parseSingleMermaidNode(text: string): SemanticNode | null {
  const t = text.trim();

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
