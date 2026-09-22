import ELK from 'elkjs/lib/elk.bundled.js';
import {
  parseXmlToSemanticGraph,
  serializePositionedGraphToDrawioXml,
  type SemanticDiagramGraph,
  type SemanticNode,
  type SemanticContainer,
  type PositionedNode,
  type PositionedContainer,
  type PositionedEdge,
  type PositionedGraph
} from './layoutEngine';

export type ElkLayoutAlgorithm = 'layered' | 'mrtree' | 'stress' | 'radial' | 'box';

export interface ElkLayoutOptions {
  algorithm?: ElkLayoutAlgorithm;
  direction?: 'RIGHT' | 'DOWN' | 'LEFT' | 'UP';
  nodeSpacing?: number;
  layerSpacing?: number;
  edgeRouting?: 'ORTHOGONAL' | 'SPLINES' | 'POLYLINE';
}

const elk = new (ELK as any)();

/**
 * Applies ELK precision layout to a Draw.io XML string.
 */
export async function applyElkLayoutToXml(
  xml: string,
  options: ElkLayoutOptions = {}
): Promise<{ xml: string; success: boolean; error?: string }> {
  try {
    const graph = parseXmlToSemanticGraph(xml);
    if (!graph || graph.nodes.length === 0) {
      return { xml, success: false, error: 'No valid diagram nodes found in XML.' };
    }

    const positioned = await layoutSemanticGraphWithElk(graph, options);
    const newXml = serializePositionedGraphToDrawioXml(positioned, graph.title || 'System Architecture');

    return { xml: newXml, success: true };
  } catch (err: any) {
    console.error('ELK Layout error:', err);
    return { xml, success: false, error: err?.message || 'Failed to compute ELK layout' };
  }
}

/**
 * Computes coordinate and routing layout for a SemanticDiagramGraph using ELK.
 */
export async function layoutSemanticGraphWithElk(
  graph: SemanticDiagramGraph,
  options: ElkLayoutOptions = {}
): Promise<PositionedGraph> {
  const {
    algorithm = 'layered',
    direction = (graph.direction === 'TB' ? 'DOWN' : 'RIGHT'),
    nodeSpacing = 60,
    layerSpacing = 100,
    edgeRouting = 'ORTHOGONAL'
  } = options;

  const containers = graph.containers || [];
  const containerMap = new Map<string, SemanticContainer>();
  containers.forEach(c => containerMap.set(c.id, c));

  const nodeMap = new Map<string, SemanticNode>();
  graph.nodes.forEach(n => nodeMap.set(n.id, n));

  // Determine which node belongs to which container
  const nodeContainerMap = new Map<string, string>();
  containers.forEach(c => {
    (c.nodeIds || []).forEach(nid => nodeContainerMap.set(nid, c.id));
  });

  const topLevelElkChildren: any[] = [];
  const containerElkMap = new Map<string, any>();

  containers.forEach(c => {
    const elkContainer = {
      id: c.id,
      labels: [{ text: c.label }],
      layoutOptions: {
        'elk.algorithm': algorithm === 'mrtree' ? 'mrtree' : 'layered',
        'elk.direction': direction,
        'elk.padding': '[top=50,left=30,bottom=30,right=30]',
        'elk.spacing.nodeNode': String(nodeSpacing),
        'elk.layered.spacing.nodeNodeBetweenLayers': String(layerSpacing)
      },
      children: [] as any[]
    };
    containerElkMap.set(c.id, elkContainer);
    topLevelElkChildren.push(elkContainer);
  });

  graph.nodes.forEach(node => {
    const elkNode = {
      id: node.id,
      width: Math.max(node.width || 180, 140),
      height: Math.max(node.height || 70, 50),
      labels: [{ text: node.label }]
    };

    const cId = nodeContainerMap.get(node.id);
    if (cId && containerElkMap.has(cId)) {
      containerElkMap.get(cId).children.push(elkNode);
    } else {
      topLevelElkChildren.push(elkNode);
    }
  });

  const elkEdges = graph.edges.map((edge, idx) => {
    const fromId = edge.from || edge.source || '';
    const toId = edge.to || edge.target || '';
    return {
      id: `e_${idx}_${fromId}_${toId}`,
      sources: [fromId],
      targets: [toId],
      labels: edge.label ? [{ text: edge.label }] : []
    };
  });

  const rootElkNode: any = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': algorithm,
      'elk.direction': direction,
      'elk.spacing.nodeNode': String(nodeSpacing),
      'elk.layered.spacing.nodeNodeBetweenLayers': String(layerSpacing),
      'elk.edgeRouting': edgeRouting,
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
      'elk.layered.mergeEdges': 'true',
      'elk.hierarchyHandling': 'INCLUDE_CHILDREN'
    },
    children: topLevelElkChildren,
    edges: elkEdges
  };

  const layoutResult = await elk.layout(rootElkNode);

  const offsetX = 80;
  const offsetY = 80;
  const positionedNodes: PositionedNode[] = [];
  const positionedContainers: PositionedContainer[] = [];

  const extractPositions = (parentElk: any, parentAbsX: number, parentAbsY: number) => {
    if (!parentElk.children) return;

    for (const child of parentElk.children) {
      const absX = parentAbsX + (child.x || 0);
      const absY = parentAbsY + (child.y || 0);

      if (containerMap.has(child.id)) {
        const cont = containerMap.get(child.id)!;
        positionedContainers.push({
          ...cont,
          x: absX,
          y: absY,
          width: child.width || 300,
          height: child.height || 200
        });
        extractPositions(child, absX, absY);
      } else if (nodeMap.has(child.id)) {
        const origNode = nodeMap.get(child.id)!;
        positionedNodes.push({
          ...origNode,
          x: absX,
          y: absY,
          width: child.width || origNode.width || 180,
          height: child.height || origNode.height || 70,
          rank: 0,
          order: 0
        });
      }
    }
  };

  extractPositions(layoutResult, offsetX, offsetY);

  // Map edge waypoints
  const edgeWaypointsMap = new Map<string, Array<{ x: number; y: number }>>();
  if (layoutResult.edges) {
    for (const e of layoutResult.edges) {
      if (e.sections && e.sections.length > 0) {
        const points: Array<{ x: number; y: number }> = [];
        for (const sec of e.sections) {
          if (sec.bendPoints) {
            sec.bendPoints.forEach((bp: any) => {
              points.push({ x: bp.x + offsetX, y: bp.y + offsetY });
            });
          }
        }
        if (points.length > 0) {
          edgeWaypointsMap.set(e.id, points);
        }
      }
    }
  }

  const isLR = direction === 'RIGHT' || graph.direction === 'LR';
  const positionedEdges: PositionedEdge[] = graph.edges.map((e, idx) => {
    const from = e.from || e.source || '';
    const to = e.to || e.target || '';
    const edgeId = `e_${idx}_${from}_${to}`;
    const waypoints = edgeWaypointsMap.get(edgeId);

    return {
      ...e,
      from,
      to,
      waypoints: waypoints || [],
      exitPort: isLR ? { x: 1, y: 0.5 } : { x: 0.5, y: 1 },
      entryPort: isLR ? { x: 0, y: 0.5 } : { x: 0.5, y: 0 }
    };
  });

  let maxCanvasX = 800;
  let maxCanvasY = 600;
  positionedNodes.forEach(n => {
    maxCanvasX = Math.max(maxCanvasX, n.x + n.width);
    maxCanvasY = Math.max(maxCanvasY, n.y + n.height);
  });
  positionedContainers.forEach(c => {
    maxCanvasX = Math.max(maxCanvasX, c.x + c.width);
    maxCanvasY = Math.max(maxCanvasY, c.y + c.height);
  });

  return {
    nodes: positionedNodes,
    edges: positionedEdges,
    containers: positionedContainers,
    totalWidth: maxCanvasX + 100,
    totalHeight: maxCanvasY + 100,
    direction: isLR ? 'LR' : 'TB'
  };
}
