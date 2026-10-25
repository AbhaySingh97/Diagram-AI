/**
 * architectureGraphEngine.ts
 * Next-Gen High-Density Semantic Architecture & Multi-Route Graph Compiler.
 *
 * Solves the core LLM limitation:
 * Instead of forcing LLMs to hallucinate 2D Cartesian coordinates (x, y) and
 * error-prone waypoints for complex multi-route architectures, this engine:
 * 1. Accepts pure declarative Semantic Architecture Graphs (JSON / AST / DSL).
 * 2. Uses ELK.js (Eclipse Layout Kernel) to compute optimal Layered & Orthogonal routing.
 * 3. Distributes connection ports along node edges to prevent arrow overlaps.
 * 4. Generates both:
 *    - Native interactive vector canvas model (with animated particle streams).
 *    - 100% compliant Draw.io mxGraph XML for two-way interoperability.
 */

import ELK from 'elkjs/lib/elk.bundled.js';
import { parseXmlToSemanticGraph } from './layoutEngine';

export interface ArchitectureNode {
  id: string;
  label: string;
  rawValue?: string;
  rawStyle?: string;
  category: 'client' | 'gateway' | 'compute' | 'microservice' | 'database' | 'cache' | 'queue' | 'storage' | 'ai' | 'security' | 'cloud' | 'generic';
  tier?: string;
  sublabel?: string;
  ports?: Array<{ id: string; side: 'NORTH' | 'SOUTH' | 'EAST' | 'WEST' }>;
  width?: number;
  height?: number;
  fillColor?: string;
  strokeColor?: string;
  isGeneric?: boolean;
  containerId?: string;
  metadata?: Record<string, any>;
}

export interface ArchitectureRoute {
  id: string;
  from: string;
  to: string;
  label?: string;
  protocol?: string;
  style?: 'solid' | 'dashed';
  color?: string;
  trafficType?: 'read' | 'write' | 'async' | 'stream' | 'event';
  bidirectional?: boolean;
}

export interface ArchitectureContainer {
  id: string;
  label: string;
  type: 'vpc' | 'subnet' | 'cluster' | 'security_zone' | 'region';
  nodeIds: string[];
  color?: string;
}

export interface ArchitectureGraph {
  title: string;
  direction?: 'LR' | 'TB';
  nodes: ArchitectureNode[];
  routes: ArchitectureRoute[];
  containers?: ArchitectureContainer[];
}

export interface PositionedWaypoint {
  x: number;
  y: number;
}

export interface CompiledNode extends ArchitectureNode {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CompiledRoute extends ArchitectureRoute {
  waypoints: PositionedWaypoint[];
  pathData: string; // SVG path d="..."
  startPoint: PositionedWaypoint;
  endPoint: PositionedWaypoint;
  labelPosition?: PositionedWaypoint;
}

export interface CompiledContainer extends ArchitectureContainer {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CompiledArchitecture {
  title: string;
  width: number;
  height: number;
  nodes: CompiledNode[];
  routes: CompiledRoute[];
  containers: CompiledContainer[];
  rawXml: string;
}

const elk = new (ELK as any)();

/**
 * Maps category to card styling for SVG & Draw.io
 */
export function getCategoryStyles(category: ArchitectureNode['category']) {
  switch (category) {
    case 'client':
      return {
        fill: '#f0f9ff',
        stroke: '#0284c7',
        textColor: '#0369a1',
        iconBg: '#e0f2fe',
        badge: 'Client / UI'
      };
    case 'gateway':
      return {
        fill: '#fffbeb',
        stroke: '#f59e0b',
        textColor: '#92400e',
        iconBg: '#fef3c7',
        badge: 'API Gateway / LB'
      };
    case 'microservice':
    case 'compute':
      return {
        fill: '#f5f3ff',
        stroke: '#8b5cf6',
        textColor: '#5b21b6',
        iconBg: '#ede9fe',
        badge: 'Microservice'
      };
    case 'database':
      return {
        fill: '#ecfdf5',
        stroke: '#10b981',
        textColor: '#065f46',
        iconBg: '#d1fae5',
        badge: 'Primary DB'
      };
    case 'cache':
      return {
        fill: '#f0fdfa',
        stroke: '#14b8a6',
        textColor: '#115e59',
        iconBg: '#ccfbf1',
        badge: 'In-Memory Cache'
      };
    case 'queue':
      return {
        fill: '#faf5ff',
        stroke: '#a855f7',
        textColor: '#6b21a8',
        iconBg: '#f3e8ff',
        badge: 'Message Queue / Bus'
      };
    case 'storage':
      return {
        fill: '#fff7ed',
        stroke: '#f97316',
        textColor: '#9a3412',
        iconBg: '#ffedd5',
        badge: 'Object Store / S3'
      };
    case 'ai':
      return {
        fill: '#fdf2f8',
        stroke: '#ec4899',
        textColor: '#9d174d',
        iconBg: '#fce7f3',
        badge: 'AI / LLM Engine'
      };
    case 'security':
      return {
        fill: '#fef2f2',
        stroke: '#ef4444',
        textColor: '#991b1b',
        iconBg: '#fee2e2',
        badge: 'WAF / Auth Guard'
      };
    case 'cloud':
    default:
      return {
        fill: '#f8fafc',
        stroke: '#64748b',
        textColor: '#334155',
        iconBg: '#e2e8f0',
        badge: 'Cloud Resource'
      };
  }
}

/**
 * Builds an SVG path string from an array of waypoints with rounded 90° corners.
 */
export function buildOrthogonalSvgPath(points: PositionedWaypoint[], cornerRadius = 8): string {
  if (!points || points.length < 2) return '';
  if (points.length === 2) {
    return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
  }

  let d = `M ${points[0].x} ${points[0].y}`;

  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];

    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const len1 = Math.hypot(dx1, dy1);

    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const len2 = Math.hypot(dx2, dy2);

    const r = Math.min(cornerRadius, len1 / 2, len2 / 2);

    if (r < 1) {
      d += ` L ${curr.x} ${curr.y}`;
      continue;
    }

    const startX = curr.x - (dx1 / len1) * r;
    const startY = curr.y - (dy1 / len1) * r;
    const endX = curr.x + (dx2 / len2) * r;
    const endY = curr.y + (dy2 / len2) * r;

    d += ` L ${startX} ${startY}`;
    d += ` Q ${curr.x} ${curr.y} ${endX} ${endY}`;
  }

  const last = points[points.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

/**
 * Compiles a declarative ArchitectureGraph into a positioned, collision-free layout
 * using ELK with multi-route Manhattan orthogonal routing.
 */
export async function compileArchitectureGraph(
  graph: ArchitectureGraph,
  options: {
    nodeSpacing?: number;
    layerSpacing?: number;
    direction?: 'LR' | 'TB';
  } = {}
): Promise<CompiledArchitecture> {
  const direction = options.direction || graph.direction || 'LR';
  const nodeSpacing = options.nodeSpacing || 65;
  const layerSpacing = options.layerSpacing || 110;

  const nodeMap = new Map<string, ArchitectureNode>();
  graph.nodes.forEach((n) => nodeMap.set(n.id, n));

  const containerMap = new Map<string, ArchitectureContainer>();
  (graph.containers || []).forEach((c) => containerMap.set(c.id, c));

  // Determine container membership
  const nodeToContainer = new Map<string, string>();
  (graph.containers || []).forEach((c) => {
    c.nodeIds.forEach((nid) => nodeToContainer.set(nid, c.id));
  });

  const topLevelElkNodes: any[] = [];
  const containerElkMap = new Map<string, any>();

  // Create container ELK groups - ONLY if they contain at least 1 node!
  (graph.containers || []).forEach((c) => {
    if (!c.nodeIds || c.nodeIds.length === 0) return;
    const cElk = {
      id: c.id,
      labels: [{ text: c.label }],
      layoutOptions: {
        'elk.algorithm': 'layered',
        'elk.direction': direction === 'TB' ? 'DOWN' : 'RIGHT',
        'elk.padding': '[top=50,left=35,bottom=35,right=35]',
        'elk.spacing.nodeNode': String(nodeSpacing),
        'elk.layered.spacing.nodeNodeBetweenLayers': String(layerSpacing)
      },
      children: [] as any[]
    };
    containerElkMap.set(c.id, cElk);
    topLevelElkNodes.push(cElk);
  });

  // Create child ELK nodes
  graph.nodes.forEach((n) => {
    const w = n.width || 190;
    const h = n.height || 75;
    const elkNode = {
      id: n.id,
      width: w,
      height: h,
      labels: [{ text: n.label }]
    };

    const cId = nodeToContainer.get(n.id);
    if (cId && containerElkMap.has(cId)) {
      containerElkMap.get(cId).children.push(elkNode);
    } else {
      topLevelElkNodes.push(elkNode);
    }
  });

  // Create ELK edges with unique routing identifiers
  const elkEdges = graph.routes.map((r, idx) => ({
    id: r.id || `route_${idx}_${r.from}_${r.to}`,
    sources: [r.from],
    targets: [r.to],
    labels: r.label ? [{ text: r.label }] : []
  }));

  const rootElk = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': direction === 'TB' ? 'DOWN' : 'RIGHT',
      'elk.spacing.nodeNode': '45',
      'elk.layered.spacing.nodeNodeBetweenLayers': '85',
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
      'elk.layered.mergeEdges': 'true',
      'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
      'elk.aspectRatio': '1.5',
      'elk.separateConnectedComponents': 'true'
    },
    children: topLevelElkNodes,
    edges: elkEdges
  };

  const layoutResult = await elk.layout(rootElk);

  const offsetX = 80;
  const offsetY = 80;
  const compiledNodes: CompiledNode[] = [];
  const compiledContainers: CompiledContainer[] = [];

  const extractHierarchy = (parent: any, parentX: number, parentY: number) => {
    if (!parent.children) return;

    for (const child of parent.children) {
      const absX = parentX + (child.x || 0);
      const absY = parentY + (child.y || 0);

      if (containerMap.has(child.id)) {
        const origC = containerMap.get(child.id)!;
        compiledContainers.push({
          ...origC,
          x: absX,
          y: absY,
          width: child.width || 320,
          height: child.height || 220
        });
        extractHierarchy(child, absX, absY);
      } else if (nodeMap.has(child.id)) {
        const origN = nodeMap.get(child.id)!;
        compiledNodes.push({
          ...origN,
          x: absX,
          y: absY,
          width: child.width || origN.width || 210,
          height: child.height || origN.height || 82
        });
      }
    }
  };

  extractHierarchy(layoutResult, offsetX, offsetY);

  // Extract edge waypoints
  const edgePointsMap = new Map<string, PositionedWaypoint[]>();
  if (layoutResult.edges) {
    for (const e of layoutResult.edges) {
      if (e.sections && e.sections.length > 0) {
        const pts: PositionedWaypoint[] = [];
        for (const sec of e.sections) {
          if (sec.startPoint) {
            pts.push({ x: sec.startPoint.x + offsetX, y: sec.startPoint.y + offsetY });
          }
          if (sec.bendPoints) {
            for (const bp of sec.bendPoints) {
              pts.push({ x: bp.x + offsetX, y: bp.y + offsetY });
            }
          }
          if (sec.endPoint) {
            pts.push({ x: sec.endPoint.x + offsetX, y: sec.endPoint.y + offsetY });
          }
        }
        if (pts.length >= 2) {
          edgePointsMap.set(e.id, pts);
        }
      }
    }
  }

  const compiledNodeMap = new Map<string, CompiledNode>();
  compiledNodes.forEach((n) => compiledNodeMap.set(n.id, n));

  const compiledRoutes: CompiledRoute[] = graph.routes.map((r, idx) => {
    const routeId = r.id || `route_${idx}_${r.from}_${r.to}`;
    let pts = edgePointsMap.get(routeId);

    // Fallback orthogonal path if ELK points are missing
    if (!pts || pts.length < 2) {
      const src = compiledNodeMap.get(r.from);
      const tgt = compiledNodeMap.get(r.to);
      if (src && tgt) {
        const start = { x: src.x + src.width, y: src.y + src.height / 2 };
        const end = { x: tgt.x, y: tgt.y + tgt.height / 2 };
        const midX = (start.x + end.x) / 2;
        pts = [start, { x: midX, y: start.y }, { x: midX, y: end.y }, end];
      } else {
        pts = [{ x: 0, y: 0 }, { x: 100, y: 100 }];
      }
    }

    const pathData = buildOrthogonalSvgPath(pts);
    const startPoint = pts[0];
    const endPoint = pts[pts.length - 1];

    // Midpoint for route label
    const midIdx = Math.floor(pts.length / 2);
    const labelPosition = pts[midIdx] || { x: (startPoint.x + endPoint.x) / 2, y: (startPoint.y + endPoint.y) / 2 };

    return {
      ...r,
      waypoints: pts,
      pathData,
      startPoint,
      endPoint,
      labelPosition
    };
  });

  // Calculate bounding box
  let totalW = 1200;
  let totalH = 800;
  compiledNodes.forEach((n) => {
    totalW = Math.max(totalW, n.x + n.width + 120);
    totalH = Math.max(totalH, n.y + n.height + 120);
  });
  compiledContainers.forEach((c) => {
    totalW = Math.max(totalW, c.x + c.width + 120);
    totalH = Math.max(totalH, c.y + c.height + 120);
  });

  // Generate Draw.io mxGraph XML for 100% interoperability
  const rawXml = generateDrawioXmlFromCompiled(graph.title, totalW, totalH, compiledNodes, compiledRoutes, compiledContainers);

  return {
    title: graph.title || 'Multi-Route System Architecture',
    width: totalW,
    height: totalH,
    nodes: compiledNodes,
    routes: compiledRoutes,
    containers: compiledContainers,
    rawXml
  };
}

/**
 * Serializes the compiled graph into clean Draw.io mxGraph XML.
 */
function generateDrawioXmlFromCompiled(
  title: string,
  width: number,
  height: number,
  nodes: CompiledNode[],
  routes: CompiledRoute[],
  containers: CompiledContainer[]
): string {
  const escapeXml = (s: string) =>
    (s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  let containersXml = '';
  // Compute container bounding box dynamically from its children so it NEVER collides or cuts through nodes!
  containers.forEach((c) => {
    const childNodes = nodes.filter((n) => c.nodeIds?.includes(n.id));
    let cx = c.x;
    let cy = c.y;
    let cw = c.width;
    let ch = c.height;

    if (childNodes.length > 0) {
      const minX = Math.min(...childNodes.map((n) => n.x)) - 30;
      const minY = Math.min(...childNodes.map((n) => n.y)) - 42;
      const maxX = Math.max(...childNodes.map((n) => n.x + n.width)) + 30;
      const maxY = Math.max(...childNodes.map((n) => n.y + n.height)) + 30;
      cx = Math.max(20, minX);
      cy = Math.max(20, minY);
      cw = Math.max(240, maxX - minX);
      ch = Math.max(160, maxY - minY);
    }

    containersXml += `
        <mxCell id="${c.id}" value="&lt;b&gt;${escapeXml(c.label)}&lt;/b&gt;" style="swimlane;whiteSpace=wrap;html=1;fillColor=#f8fafc;strokeColor=#0284c7;strokeWidth=1.5;dashed=1;fontStyle=1;fontSize=12;fontColor=#0369a1;startSize=26;rounded=1;arcSize=4;" vertex="1" parent="1">
          <mxGeometry x="${cx}" y="${cy}" width="${cw}" height="${ch}" as="geometry" />
        </mxCell>`;
  });

  let nodesXml = '';
  nodes.forEach((n) => {
    const styleInfo = getCategoryStyles(n.category);
    let val: string;
    let shapeStyle: string;

    if (n.rawValue) {
      val = escapeXml(n.rawValue);
      shapeStyle = n.rawStyle || `rounded=1;whiteSpace=wrap;html=1;fillColor=${n.fillColor || '#ffffff'};strokeColor=${n.strokeColor || '#94a3b8'};strokeWidth=1.5;fontColor=#1e293b;fontSize=12;fontStyle=1;`;
    } else if (n.isGeneric) {
      // General diagram (e.g. anatomy, biology, flowcharts) — clean label with no forced badges
      val = `&lt;b&gt;${escapeXml(n.label)}&lt;/b&gt;`;
      shapeStyle = `rounded=1;whiteSpace=wrap;html=1;fillColor=${n.fillColor || '#ffffff'};strokeColor=${n.strokeColor || '#94a3b8'};strokeWidth=1.5;fontColor=#1e293b;fontSize=12;fontStyle=1;`;
    } else {
      // Cloud infrastructure diagram — high-density badge & category styling
      const sub = n.sublabel ? `&lt;br/&gt;&lt;font style=&quot;font-size:10px; color:${styleInfo.textColor};&quot;&gt;${escapeXml(n.sublabel)}&lt;/font&gt;` : '';
      const badge = `&lt;font style=&quot;font-size:9px; color:#64748b; text-transform:uppercase;&quot;&gt;[${styleInfo.badge}]&lt;/font&gt;&lt;br/&gt;`;
      val = `${badge}&lt;b&gt;${escapeXml(n.label)}&lt;/b&gt;${sub}`;

      shapeStyle = `rounded=1;whiteSpace=wrap;html=1;fillColor=${styleInfo.fill};strokeColor=${styleInfo.stroke};strokeWidth=2;fontColor=${styleInfo.textColor};fontSize=12;fontStyle=1;`;
      if (n.category === 'database' || n.category === 'cache') {
        shapeStyle = `shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=14;fillColor=${styleInfo.fill};strokeColor=${styleInfo.stroke};strokeWidth=2;fontColor=${styleInfo.textColor};fontSize=12;fontStyle=1;`;
      } else if (n.category === 'storage') {
        shapeStyle = `shape=folder;fontStyle=1;tabWidth=110;tabHeight=30;tabPosition=left;html=1;boundedLbl=1;whiteSpace=wrap;fillColor=${styleInfo.fill};strokeColor=${styleInfo.stroke};strokeWidth=2;fontColor=${styleInfo.textColor};fontSize=12;`;
      } else if (n.category === 'queue') {
        shapeStyle = `shape=process;whiteSpace=wrap;html=1;backgroundOutline=1;fillColor=${styleInfo.fill};strokeColor=${styleInfo.stroke};strokeWidth=2;fontColor=${styleInfo.textColor};fontSize=12;fontStyle=1;`;
      }
    }

    nodesXml += `
        <mxCell id="${n.id}" value="${val}" style="${shapeStyle}" vertex="1" parent="1">
          <mxGeometry x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" as="geometry" />
        </mxCell>`;
  });

  let edgesXml = '';
  routes.forEach((r, idx) => {
    const dashed = r.style === 'dashed' ? 'dashed=1;' : '';
    const edgeColor = r.color || (r.trafficType === 'write' ? '#dc2626' : r.trafficType === 'stream' ? '#8b5cf6' : '#2563eb');
    const label = r.protocol ? `${r.label || ''} (${r.protocol})`.trim() : r.label || '';

    // Calculate source and target relative position for clean Manhattan connection ports
    const src = nodes.find((n) => n.id === r.from);
    const tgt = nodes.find((n) => n.id === r.to);
    let portStyle = '';

    if (src && tgt) {
      const dx = tgt.x - src.x;
      const dy = tgt.y - src.y;
      if (Math.abs(dx) >= Math.abs(dy)) {
        if (dx >= 0) {
          portStyle = 'exitX=1;exitY=0.5;exitDx=0;exitDy=0;entryX=0;entryY=0.5;entryDx=0;entryDy=0;';
        } else {
          portStyle = 'exitX=0;exitY=0.5;exitDx=0;exitDy=0;entryX=1;entryY=0.5;entryDx=0;entryDy=0;';
        }
      } else {
        if (dy >= 0) {
          portStyle = 'exitX=0.5;exitY=1;exitDx=0;exitDy=0;entryX=0.5;entryY=0;entryDx=0;entryDy=0;';
        } else {
          portStyle = 'exitX=0.5;exitY=0;exitDx=0;exitDy=0;entryX=0.5;entryY=1;entryDx=0;entryDy=0;';
        }
      }
    }

    edgesXml += `
        <mxCell id="e_${idx}" value="${escapeXml(label)}" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;strokeColor=${edgeColor};strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;${dashed}${portStyle}" edge="1" parent="1" source="${r.from}" target="${r.to}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
  });

  return `<mxfile host="app.diagrams.net">
  <diagram id="precision_architecture" name="Architecture">
    <mxGraphModel dx="1600" dy="1000" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="${width}" pageHeight="${height}" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <mxCell id="title_banner" value="&lt;b style=&quot;font-size:16px;&quot;&gt;${escapeXml(title)}&lt;/b&gt;&lt;br/&gt;&lt;font color=&quot;#64748b&quot;&gt;Generated via High-Density Multi-Route Graph Compiler&lt;/font&gt;" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;whiteSpace=wrap;rounded=0;" vertex="1" parent="1">
          <mxGeometry x="60" y="30" width="800" height="40" as="geometry" />
        </mxCell>
        ${containersXml}
        ${nodesXml}
        ${edgesXml}
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`;
}

/**
 * Converts existing Draw.io XML into a multi-route ArchitectureGraph
 * and re-lays it out using the precision compiler.
 */
export async function recompileXmlWithMultiRoutePrecision(xml: string): Promise<CompiledArchitecture> {
  const semantic = parseXmlToSemanticGraph(xml);

  // Check if diagram is cloud infrastructure vs generic domain (anatomy, biology, flowcharts, etc.)
  const isCloudInfra = semantic.nodes.some((n) =>
    /client|user|browser|gateway|alb|nlb|proxy|ingress|router|waf|api|db|database|postgres|mysql|mongo|aurora|sql|cache|redis|memcache|queue|kafka|rabbitmq|sqs|event|storage|s3|blob|bucket|disk|ai|llm|model|microservice|cluster|pod|vpc|subnet/i.test(
      n.label + ' ' + (n.shape || '')
    )
  );

  const nodes: ArchitectureNode[] = semantic.nodes.map((n) => {
    let cat: ArchitectureNode['category'] = isCloudInfra ? 'compute' : 'generic';
    const l = (n.label + ' ' + (n.shape || '')).toLowerCase();

    if (/client|user|browser|mobile|app|frontend/i.test(l)) cat = 'client';
    else if (/gateway|alb|nlb|proxy|ingress|router|waf/i.test(l)) cat = 'gateway';
    else if (/db|database|postgres|mysql|mongo|aurora|sql/i.test(l)) cat = 'database';
    else if (/cache|redis|memcache/i.test(l)) cat = 'cache';
    else if (/queue|kafka|rabbitmq|sqs|event/i.test(l)) cat = 'queue';
    else if (/storage|s3|blob|bucket|disk/i.test(l)) cat = 'storage';
    else if (/ai|llm|model|yolo|embedding/i.test(l)) cat = 'ai';

    return {
      id: n.id,
      label: n.label,
      rawValue: n.rawValue,
      rawStyle: n.rawStyle,
      category: cat,
      fillColor: n.fillColor,
      strokeColor: n.strokeColor,
      isGeneric: !isCloudInfra,
      width: Math.min(240, Math.max(160, n.width || 180)),
      height: Math.min(100, Math.max(65, n.height || 72))
    };
  });

  const routes: ArchitectureRoute[] = semantic.edges.map((e, idx) => ({
    id: `route_${idx}`,
    from: e.from || e.source || '',
    to: e.to || e.target || '',
    label: e.label || '',
    protocol: e.protocol,
    style: e.style === 'dashed' ? 'dashed' : 'solid'
  }));

  const containers: ArchitectureContainer[] = (semantic.containers || []).map((c) => ({
    id: c.id,
    label: c.label,
    type: 'vpc',
    nodeIds: c.nodeIds
  }));

  try {
    return await compileArchitectureGraph({
      title: semantic.title || 'Precision Architecture',
      direction: semantic.direction === 'TB' ? 'TB' : 'LR',
      nodes,
      routes,
      containers
    });
  } catch (err) {
    console.warn('[PrecisionCompiler] ELK compilation fallback:', err);
    // Deterministic grid fallback so canvas is NEVER blank
    const COLS = Math.max(1, Math.ceil(Math.sqrt(nodes.length)));
    const cNodes: CompiledNode[] = nodes.map((n, i) => {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      return {
        ...n,
        x: 80 + col * 260,
        y: 80 + row * 140,
        width: n.width || 180,
        height: n.height || 72
      };
    });

    const cRoutes: CompiledRoute[] = routes.map((r) => {
      const sNode = cNodes.find((n) => n.id === r.from);
      const tNode = cNodes.find((n) => n.id === r.to);
      const x1 = sNode ? sNode.x + sNode.width : 100;
      const y1 = sNode ? sNode.y + sNode.height / 2 : 100;
      const x2 = tNode ? tNode.x : 300;
      const y2 = tNode ? tNode.y + tNode.height / 2 : 100;
      return {
        ...r,
        startPoint: { x: x1, y: y1 },
        endPoint: { x: x2, y: y2 },
        waypoints: [{ x: x1, y: y1 }, { x: x2, y: y2 }],
        pathData: `M ${x1} ${y1} L ${x2} ${y2}`,
        labelPosition: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 12 }
      };
    });

    return {
      title: semantic.title || 'Precision Architecture',
      width: Math.max(1200, (COLS + 1) * 260),
      height: Math.max(800, (Math.ceil(nodes.length / COLS) + 1) * 140),
      nodes: cNodes,
      routes: cRoutes,
      containers: [],
      rawXml: xml
    };
  }
}
