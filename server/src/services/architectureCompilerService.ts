import ELK, { ElkNode, ElkExtendedEdge } from 'elkjs';
import { CollisionResolver } from '../engine/spatial/CollisionResolver';
import { DiagramSanitizer } from '../engine/semantic/DiagramSanitizer';

export interface ArchitectureGraphNode {
  id: string;
  label: string;
  type?: string;
  category: 'client' | 'gateway' | 'service' | 'database' | 'cache' | 'queue' | 'storage' | 'external' | 'security' | 'custom';
  tier?: string;
  parentBoundary?: string;
  technology?: string;
  cloudProvider?: 'aws' | 'gcp' | 'azure' | 'kubernetes' | 'generic';
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  metadata?: Record<string, any>;
}

export interface ArchitectureGraphEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  protocol?: string;
  isBidirectional?: boolean;
  isEncrypted?: boolean;
  trafficWeight?: number;
  points?: Array<{ x: number; y: number }>;
}

export interface ArchitectureGraphBoundary {
  id: string;
  label: string;
  type: 'internet' | 'vpc' | 'subnet' | 'dmz' | 'kubernetes_cluster' | 'private_network' | 'custom';
  childrenIds: string[];
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

export interface ArchitectureGraphAST {
  id?: string;
  title?: string;
  description?: string;
  nodes: ArchitectureGraphNode[];
  edges: ArchitectureGraphEdge[];
  boundaries?: ArchitectureGraphBoundary[];
  metadata?: Record<string, any>;
}

const elk = new ELK();

/**
 * Enterprise ELK-based Graph Layout Engine
 * Computes deterministic, high-precision Manhattan orthogonal layout
 */
export async function layoutArchitectureGraph(rawAst: ArchitectureGraphAST): Promise<ArchitectureGraphAST> {
  const sanitizedReport = DiagramSanitizer.sanitize(rawAst);
  const ast = sanitizedReport.sanitizedAst;
  const nodeMap = new Map<string, ArchitectureGraphNode>();
  ast.nodes.forEach(n => nodeMap.set(n.id, { ...n }));

  // Default dimensions by category
  const defaultDimensions: Record<string, { w: number; h: number }> = {
    client: { w: 160, h: 70 },
    gateway: { w: 180, h: 80 },
    service: { w: 190, h: 85 },
    database: { w: 170, h: 90 },
    cache: { w: 160, h: 75 },
    queue: { w: 170, h: 75 },
    storage: { w: 170, h: 85 },
    security: { w: 180, h: 80 },
    external: { w: 160, h: 70 },
    custom: { w: 160, h: 70 }
  };

  const elkNodes: ElkNode[] = ast.nodes.map(node => {
    const dim = defaultDimensions[node.category] || { w: 160, h: 70 };
    return {
      id: node.id,
      width: node.width || dim.w,
      height: node.height || dim.h,
      layoutOptions: {
        'elk.padding': '[top=15,left=15,bottom=15,right=15]',
        'elk.portConstraints': 'FREE'
      }
    };
  });

  const nodeIds = new Set(ast.nodes.map(n => n.id));

  const elkEdges: ElkExtendedEdge[] = ast.edges
    .filter(edge => nodeIds.has(edge.source) && nodeIds.has(edge.target))
    .map(edge => ({
      id: edge.id,
      sources: [edge.source],
      targets: [edge.target]
    }));

  const rootElkGraph: ElkNode = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.spacing.nodeNode': '70',
      'elk.layered.spacing.nodeNodeBetweenLayers': '100',
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
      'elk.layered.mergeEdges': 'true',
      'elk.separateConnectedComponents': 'true',
      'elk.aspectRatio': '1.6'
    },
    children: elkNodes,
    edges: elkEdges
  };

  try {
    const layouted = await elk.layout(rootElkGraph);

    // Map computed coordinates back to nodes
    if (layouted.children) {
      layouted.children.forEach(child => {
        const existing = nodeMap.get(child.id);
        if (existing) {
          existing.x = child.x || 0;
          existing.y = child.y || 0;
          existing.width = child.width || existing.width || 160;
          existing.height = child.height || existing.height || 70;
        }
      });
    }

    // Zero-Overlap Spatial Physics & Collision Relaxation Pass
    const collidableNodes = Array.from(nodeMap.values()).map(n => ({
      id: n.id,
      x: n.x ?? 0,
      y: n.y ?? 0,
      width: n.width ?? 160,
      height: n.height ?? 70
    }));

    const collidableContainers = (ast.boundaries || []).map(b => ({
      id: b.id,
      x: b.x ?? 0,
      y: b.y ?? 0,
      width: b.width ?? 300,
      height: b.height ?? 200,
      childrenIds: b.childrenIds || []
    }));

    const resolved = CollisionResolver.resolve(collidableNodes, collidableContainers, {
      minNodeSeparation: 35,
      minContainerSeparation: 45,
      containerPadding: 35,
      maxIterations: 60
    });

    resolved.nodes.forEach(rn => {
      const existing = nodeMap.get(rn.id);
      if (existing) {
        existing.x = rn.x;
        existing.y = rn.y;
        existing.width = rn.width;
        existing.height = rn.height;
      }
    });

    // Map computed edge routes bendpoints
    const updatedEdges = ast.edges.map(edge => {
      const elkEdge = layouted.edges?.find(e => e.id === edge.id);
      const points: Array<{ x: number; y: number }> = [];

      if (elkEdge?.sections) {
        elkEdge.sections.forEach(sec => {
          if (sec.startPoint) points.push({ x: sec.startPoint.x, y: sec.startPoint.y });
          if (sec.bendPoints) {
            sec.bendPoints.forEach(bp => points.push({ x: bp.x, y: bp.y }));
          }
          if (sec.endPoint) points.push({ x: sec.endPoint.x, y: sec.endPoint.y });
        });
      }

      return {
        ...edge,
        points: points.length > 0 ? points : undefined
      };
    });

    // Compute bounding boxes for boundaries
    const containerLookup = new Map(resolved.containers.map(c => [c.id, c]));
    const updatedBoundaries = (ast.boundaries || []).map(b => {
      const resolvedCont = containerLookup.get(b.id);
      if (resolvedCont) {
        return {
          ...b,
          x: resolvedCont.x,
          y: resolvedCont.y,
          width: resolvedCont.width,
          height: resolvedCont.height
        };
      }

      const childrenNodes = b.childrenIds.map(id => nodeMap.get(id)).filter(Boolean) as ArchitectureGraphNode[];
      if (childrenNodes.length === 0) {
        return { ...b, x: 50, y: 50, width: 300, height: 200 };
      }

      const minX = Math.min(...childrenNodes.map(n => n.x || 0)) - 35;
      const minY = Math.min(...childrenNodes.map(n => n.y || 0)) - 45;
      const maxX = Math.max(...childrenNodes.map(n => (n.x || 0) + (n.width || 160))) + 35;
      const maxY = Math.max(...childrenNodes.map(n => (n.y || 0) + (n.height || 70))) + 35;

      return {
        ...b,
        x: Math.max(0, minX),
        y: Math.max(0, minY),
        width: Math.max(200, maxX - minX),
        height: Math.max(150, maxY - minY)
      };
    });

    return {
      ...ast,
      nodes: Array.from(nodeMap.values()),
      edges: updatedEdges,
      boundaries: updatedBoundaries
    };
  } catch (err) {
    console.warn('[LayoutEngine] ELK layout failed, falling back to grid placement:', err);
    return fallbackGridLayout(ast);
  }
}

/**
 * Deterministic Grid Layout fallback if ELK encounters a cyclic or edge resolution issue
 */
function fallbackGridLayout(ast: ArchitectureGraphAST): ArchitectureGraphAST {
  const COL_WIDTH = 240;
  const ROW_HEIGHT = 150;
  const COLS = Math.ceil(Math.sqrt(ast.nodes.length || 1));

  const updatedNodes = ast.nodes.map((node, idx) => {
    const col = idx % COLS;
    const row = Math.floor(idx / COLS);
    return {
      ...node,
      x: 60 + col * COL_WIDTH,
      y: 60 + row * ROW_HEIGHT,
      width: node.width || 170,
      height: node.height || 80
    };
  });

  return {
    ...ast,
    nodes: updatedNodes
  };
}

/**
 * Converts Architecture Graph AST to High-Precision Draw.io XML
 */
export function convertAstToDrawioXml(ast: ArchitectureGraphAST): string {
  const categoryStyles: Record<string, string> = {
    client: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#E1F5FE;strokeColor=#0288D1;strokeWidth=2;fontColor=#01579B;fontStyle=1;',
    gateway: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#FFF3E0;strokeColor=#FB8C00;strokeWidth=2;fontColor=#E65100;fontStyle=1;',
    service: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#E8F5E9;strokeColor=#43A047;strokeWidth=2;fontColor=#1B5E20;fontStyle=1;',
    database: 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=15;fillColor=#F3E5F5;strokeColor=#8E24AA;strokeWidth=2;fontColor=#4A148C;fontStyle=1;',
    cache: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#FFEBEE;strokeColor=#E53935;strokeWidth=2;fontColor=#B71C1C;fontStyle=1;',
    queue: 'shape=step;perimeter=stepPerimeter;whiteSpace=wrap;html=1;fixedSize=1;fillColor=#FFF8E1;strokeColor=#FFA000;strokeWidth=2;fontColor=#FF6F00;fontStyle=1;',
    storage: 'shape=folder;fontStyle=1;tabWidth=110;tabHeight=30;tabPosition=left;html=1;boundedLbl=1;fillColor=#ECEFF1;strokeColor=#607D8B;strokeWidth=2;fontColor=#263238;',
    security: 'shape=hexagon;perimeter=hexagonPerimeter2;whiteSpace=wrap;html=1;size=0.15;fillColor=#FBE9E7;strokeColor=#D84315;strokeWidth=2;fontColor=#BF360C;fontStyle=1;',
    external: 'rounded=1;dashed=1;whiteSpace=wrap;html=1;fillColor=#FAFAFA;strokeColor=#9E9E9E;strokeWidth=2;fontColor=#424242;fontStyle=1;',
    custom: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#757575;strokeWidth=1.5;fontColor=#212121;'
  };

  const boundaryStyles: Record<string, string> = {
    internet: 'rounded=1;dashed=1;whiteSpace=wrap;html=1;fillColor=none;strokeColor=#B0BEC5;strokeWidth=2;align=left;verticalAlign=top;spacingLeft=10;fontColor=#546E7A;fontStyle=2;',
    vpc: 'rounded=1;dashed=1;whiteSpace=wrap;html=1;fillColor=#F5F7FA;strokeColor=#1976D2;strokeWidth=2;align=left;verticalAlign=top;spacingLeft=12;fontColor=#0D47A1;fontStyle=1;',
    subnet: 'rounded=1;dashed=1;whiteSpace=wrap;html=1;fillColor=none;strokeColor=#388E3C;strokeWidth=1.5;align=left;verticalAlign=top;spacingLeft=10;fontColor=#1B5E20;fontStyle=2;',
    dmz: 'rounded=1;dashed=1;whiteSpace=wrap;html=1;fillColor=#FFFDE7;strokeColor=#FBC02D;strokeWidth=2;align=left;verticalAlign=top;spacingLeft=10;fontColor=#F57F17;fontStyle=1;',
    kubernetes_cluster: 'rounded=1;dashed=1;whiteSpace=wrap;html=1;fillColor=#EBF3FA;strokeColor=#326CE5;strokeWidth=2;align=left;verticalAlign=top;spacingLeft=10;fontColor=#1A4480;fontStyle=1;',
    private_network: 'rounded=1;dashed=1;whiteSpace=wrap;html=1;fillColor=#F1F8E9;strokeColor=#689F38;strokeWidth=2;align=left;verticalAlign=top;spacingLeft=10;fontColor=#33691E;fontStyle=1;',
    custom: 'rounded=1;dashed=1;whiteSpace=wrap;html=1;fillColor=none;strokeColor=#9E9E9E;strokeWidth=1.5;align=left;verticalAlign=top;spacingLeft=10;'
  };

  const xmlParts: string[] = [
    '<mxfile host="DiagramAI" modified="' + new Date().toISOString() + '" agent="EnterpriseCompiler" version="1.0">',
    '  <diagram id="' + (ast.id || 'arch-diagram') + '" name="' + (escapeXml(ast.title || 'Architecture Diagram')) + '">',
    '    <mxGraphModel dx="1422" dy="854" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1920" pageHeight="1080" math="0" shadow="0">',
    '      <root>',
    '        <mxCell id="0" />',
    '        <mxCell id="1" parent="0" />'
  ];

  // Boundaries (Containers behind nodes)
  (ast.boundaries || []).forEach(b => {
    const style = boundaryStyles[b.type] || boundaryStyles.custom;
    const x = b.x ?? 40;
    const y = b.y ?? 40;
    const w = b.width ?? 400;
    const h = b.height ?? 300;
    const label = escapeXml(b.label || b.type.toUpperCase());

    xmlParts.push(
      `        <mxCell id="${escapeXml(b.id)}" value="${label}" style="${style}" vertex="1" parent="1">`,
      `          <mxGeometry x="${x}" y="${y}" width="${w}" height="${h}" as="geometry" />`,
      `        </mxCell>`
    );
  });

  // Nodes
  ast.nodes.forEach(n => {
    const style = categoryStyles[n.category] || categoryStyles.custom;
    const x = n.x ?? 100;
    const y = n.y ?? 100;
    const w = n.width ?? 160;
    const h = n.height ?? 75;
    const label = escapeXml(n.label + (n.technology ? `\n[${n.technology}]` : ''));

    xmlParts.push(
      `        <mxCell id="${escapeXml(n.id)}" value="${label}" style="${style}" vertex="1" parent="1">`,
      `          <mxGeometry x="${x}" y="${y}" width="${w}" height="${h}" as="geometry" />`,
      `        </mxCell>`
    );
  });

  // Edges
  ast.edges.forEach(e => {
    const edgeStyle = [
      'edgeStyle=orthogonalEdgeStyle',
      'rounded=1',
      'orthogonalLoop=1',
      'jettySize=auto',
      'html=1',
      e.isBidirectional ? 'startArrow=classic;endArrow=classic' : 'endArrow=classic',
      'strokeWidth=2',
      e.isEncrypted ? 'strokeColor=#2E7D32;' : 'strokeColor=#455A64;',
      'fontColor=#263238',
      'fontSize=11'
    ].join(';');

    const label = escapeXml(e.label || e.protocol || '');

    xmlParts.push(
      `        <mxCell id="${escapeXml(e.id)}" value="${label}" style="${edgeStyle}" edge="1" parent="1" source="${escapeXml(e.source)}" target="${escapeXml(e.target)}">`,
      `          <mxGeometry relative="1" as="geometry">`
    );

    if (e.points && e.points.length > 0) {
      xmlParts.push('            <Array as="points">');
      e.points.forEach(pt => {
        xmlParts.push(`              <mxPoint x="${pt.x}" y="${pt.y}" />`);
      });
      xmlParts.push('            </Array>');
    }

    xmlParts.push(
      `          </mxGeometry>`,
      `        </mxCell>`
    );
  });

  xmlParts.push(
    '      </root>',
    '    </mxGraphModel>',
    '  </diagram>',
    '</mxfile>'
  );

  return xmlParts.join('\n');
}

/**
 * Reverse Compiler: Parses Draw.io XML into Architecture Graph AST
 */
export function parseDrawioXmlToAst(xml: string): ArchitectureGraphAST {
  const nodes: ArchitectureGraphNode[] = [];
  const edges: ArchitectureGraphEdge[] = [];
  const boundaries: ArchitectureGraphBoundary[] = [];

  // Match vertex cells
  const vertexRegex = /<mxCell\s+id="([^"]+)"\s+value="([^"]*)"\s+style="([^"]*)"\s+vertex="1"[^>]*>([\s\S]*?)<\/mxCell>/gi;
  let match: RegExpExecArray | null;

  while ((match = vertexRegex.exec(xml)) !== null) {
    const id = match[1];
    const rawValue = unescapeXml(match[2]);
    const style = match[3];
    const inner = match[4];

    // Extract geometry
    const geoMatch = /<mxGeometry\s+x="([^"]*)"\s+y="([^"]*)"\s+width="([^"]*)"\s+height="([^"]*)"/i.exec(inner);
    const x = geoMatch ? parseFloat(geoMatch[1]) : 100;
    const y = geoMatch ? parseFloat(geoMatch[2]) : 100;
    const width = geoMatch ? parseFloat(geoMatch[3]) : 160;
    const height = geoMatch ? parseFloat(geoMatch[4]) : 75;

    // Check if it's a boundary container
    if (style.includes('dashed=1') && (style.includes('align=left') || style.includes('verticalAlign=top') || width > 300)) {
      boundaries.push({
        id,
        label: rawValue.replace(/\n.*$/, '').trim(),
        type: detectBoundaryType(rawValue, style),
        childrenIds: [],
        x,
        y,
        width,
        height
      });
    } else {
      // It's an architecture node
      const lines = rawValue.split('\n');
      const label = lines[0].trim();
      const techMatch = lines[1]?.match(/\[(.*?)\]/);
      const technology = techMatch ? techMatch[1] : undefined;
      const category = detectNodeCategory(label, style, technology);

      nodes.push({
        id,
        label,
        category,
        technology,
        x,
        y,
        width,
        height
      });
    }
  }

  // Match edge cells
  const edgeRegex = /<mxCell\s+id="([^"]+)"(?:\s+value="([^"]*)")?\s+style="([^"]*)"\s+edge="1"[^>]*source="([^"]+)"\s+target="([^"]+)"[^>]*>([\s\S]*?)<\/mxCell>/gi;
  while ((match = edgeRegex.exec(xml)) !== null) {
    const id = match[1];
    const label = unescapeXml(match[2] || '');
    const style = match[3];
    const source = match[4];
    const target = match[5];
    const inner = match[6];

    const isBidirectional = style.includes('startArrow=classic') && style.includes('endArrow=classic');
    const isEncrypted = style.includes('#2E7D32') || label.toLowerCase().includes('https') || label.toLowerCase().includes('tls');

    // Extract points if any
    const points: Array<{ x: number; y: number }> = [];
    const pointRegex = /<mxPoint\s+x="([^"]*)"\s+y="([^"]*)"/gi;
    let ptMatch: RegExpExecArray | null;
    while ((ptMatch = pointRegex.exec(inner)) !== null) {
      points.push({ x: parseFloat(ptMatch[1]), y: parseFloat(ptMatch[2]) });
    }

    edges.push({
      id,
      source,
      target,
      label,
      protocol: label.split(' ')[0] || undefined,
      isBidirectional,
      isEncrypted,
      points: points.length > 0 ? points : undefined
    });
  }

  // Associate nodes with boundaries
  boundaries.forEach(b => {
    const bx = b.x || 0;
    const by = b.y || 0;
    const bw = b.width || 0;
    const bh = b.height || 0;

    nodes.forEach(n => {
      const nx = n.x || 0;
      const ny = n.y || 0;
      if (nx >= bx && nx <= bx + bw && ny >= by && ny <= by + bh) {
        b.childrenIds.push(n.id);
        n.parentBoundary = b.id;
      }
    });
  });

  return {
    nodes,
    edges,
    boundaries
  };
}

function detectBoundaryType(label: string, style: string): ArchitectureGraphBoundary['type'] {
  const l = label.toLowerCase();
  if (l.includes('vpc')) return 'vpc';
  if (l.includes('subnet')) return 'subnet';
  if (l.includes('internet') || l.includes('public')) return 'internet';
  if (l.includes('dmz')) return 'dmz';
  if (l.includes('k8s') || l.includes('kubernetes') || l.includes('cluster')) return 'kubernetes_cluster';
  if (l.includes('private')) return 'private_network';
  return 'custom';
}

function detectNodeCategory(label: string, style: string, tech?: string): ArchitectureGraphNode['category'] {
  const text = (label + ' ' + (tech || '')).toLowerCase();
  if (text.includes('client') || text.includes('user') || text.includes('mobile') || text.includes('browser') || text.includes('spa')) return 'client';
  if (text.includes('gateway') || text.includes('kong') || text.includes('nginx') || text.includes('alb') || text.includes('traefik') || text.includes('envoy')) return 'gateway';
  if (text.includes('database') || text.includes('postgres') || text.includes('mysql') || text.includes('mongo') || text.includes('rds') || text.includes('dynamodb')) return 'database';
  if (text.includes('redis') || text.includes('cache') || text.includes('memcached')) return 'cache';
  if (text.includes('kafka') || text.includes('rabbit') || text.includes('queue') || text.includes('sqs') || text.includes('pubsub')) return 'queue';
  if (text.includes('s3') || text.includes('storage') || text.includes('bucket') || text.includes('blob') || text.includes('minio')) return 'storage';
  if (text.includes('auth') || text.includes('shield') || text.includes('firewall') || text.includes('waf') || text.includes('keycloak') || text.includes('cognito')) return 'security';
  if (text.includes('third party') || text.includes('external') || text.includes('stripe') || text.includes('sendgrid') || text.includes('github')) return 'external';
  return 'service';
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function unescapeXml(str: string): string {
  return str
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');
}
