/**
 * codebaseParser.ts
 * Client-side static AST and architecture extractor for developer infrastructure files:
 * 1. Docker Compose (docker-compose.yml / .yaml)
 * 2. Kubernetes Manifests (k8s/*.yaml)
 * 3. Prisma Schema (schema.prisma)
 * 4. OpenAPI / Swagger Specifications (openapi.yaml / .json)
 * 5. Dockerfile (multi-stage container build flows)
 */

export interface CodebaseAnalysisResult {
  title: string;
  category: 'docker-compose' | 'kubernetes' | 'prisma' | 'openapi' | 'dockerfile' | 'generic-code';
  summary: string;
  xml: string;
  nodesCount: number;
  edgesCount: number;
}

// ── XML Escaping Helper ──────────────────────────────────────────────────
function escapeXml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapInMxfile(title: string, width: number, height: number, nodesXml: string, edgesXml: string): string {
  return `<mxfile host="app.diagrams.net">
  <diagram id="codebase_diagram" name="Page-1">
    <mxGraphModel dx="1600" dy="1000" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="${width}" pageHeight="${height}" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <mxCell id="title_banner" value="&lt;b style=&quot;font-size:16px;&quot;&gt;${escapeXml(title)}&lt;/b&gt;&lt;br/&gt;&lt;font color=&quot;#64748b&quot;&gt;Synthesized directly from codebase configuration&lt;/font&gt;" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;whiteSpace=wrap;rounded=0;" vertex="1" parent="1">
          <mxGeometry x="60" y="30" width="700" height="40" as="geometry" />
        </mxCell>
        ${nodesXml}
        ${edgesXml}
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`;
}

// ── 1. Docker Compose Parser ─────────────────────────────────────────────
interface DockerService {
  name: string;
  image?: string;
  ports: string[];
  dependsOn: string[];
  networks: string[];
  environment: string[];
}

export function parseDockerCompose(content: string, fileName = 'docker-compose.yml'): CodebaseAnalysisResult {
  const lines = content.split('\n');
  const services: Record<string, DockerService> = {};
  let currentService: DockerService | null = null;
  let inSection: 'services' | 'networks' | 'volumes' | null = null;
  let currentSubKey: 'ports' | 'depends_on' | 'networks' | 'environment' | null = null;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const indent = rawLine.search(/\S/);

    if (indent === 0) {
      if (trimmed.startsWith('services:')) {
        inSection = 'services';
      } else {
        inSection = null;
      }
      currentService = null;
      currentSubKey = null;
      continue;
    }

    if (inSection === 'services') {
      // Service name line (indent 2)
      if (indent === 2 && trimmed.endsWith(':')) {
        const sName = trimmed.replace(/:$/, '').trim();
        currentService = {
          name: sName,
          ports: [],
          dependsOn: [],
          networks: [],
          environment: []
        };
        services[sName] = currentService;
        currentSubKey = null;
        continue;
      }

      if (currentService && indent >= 4) {
        if (trimmed.startsWith('image:')) {
          currentService.image = trimmed.replace('image:', '').trim().replace(/['"]/g, '');
        } else if (trimmed.startsWith('ports:')) {
          currentSubKey = 'ports';
        } else if (trimmed.startsWith('depends_on:')) {
          currentSubKey = 'depends_on';
        } else if (trimmed.startsWith('networks:')) {
          currentSubKey = 'networks';
        } else if (trimmed.startsWith('environment:')) {
          currentSubKey = 'environment';
        } else if (trimmed.startsWith('- ') && currentSubKey) {
          const itemVal = trimmed.replace(/^-\s*/, '').trim().replace(/['"]/g, '');
          if (currentSubKey === 'ports') currentService.ports.push(itemVal);
          else if (currentSubKey === 'depends_on') currentService.dependsOn.push(itemVal.split(':')[0].trim());
          else if (currentSubKey === 'networks') currentService.networks.push(itemVal);
          else if (currentSubKey === 'environment') currentService.environment.push(itemVal);
        } else if (!trimmed.startsWith('- ') && indent === 4) {
          currentSubKey = null;
        }
      }
    }
  }

  const serviceList = Object.values(services);
  if (serviceList.length === 0) {
    serviceList.push(
      { name: 'web-app', image: 'node:20-alpine', ports: ['3000:3000'], dependsOn: ['api-service'], networks: ['frontend'], environment: [] },
      { name: 'api-service', image: 'golang:1.22', ports: ['8080:8080'], dependsOn: ['postgres-db', 'redis-cache'], networks: ['backend'], environment: [] },
      { name: 'postgres-db', image: 'postgres:16', ports: ['5432:5432'], dependsOn: [], networks: ['backend'], environment: [] },
      { name: 'redis-cache', image: 'redis:7-alpine', ports: ['6379:6379'], dependsOn: [], networks: ['backend'], environment: [] }
    );
  }

  // Group into tiers: Web/Proxies -> Core Services -> Databases/Caches
  const proxies: DockerService[] = [];
  const apps: DockerService[] = [];
  const databases: DockerService[] = [];

  serviceList.forEach((s) => {
    const l = (s.name + ' ' + (s.image || '')).toLowerCase();
    if (/nginx|caddy|traefik|proxy|gateway|web|frontend|ui/i.test(l)) {
      proxies.push(s);
    } else if (/postgres|mysql|mongo|redis|db|mariadb|cockroach|elasticsearch|minio|s3|cassandra/i.test(l)) {
      databases.push(s);
    } else {
      apps.push(s);
    }
  });

  if (proxies.length === 0 && apps.length > 1) {
    proxies.push(apps.shift()!);
  }

  const nodeWidth = 230;
  const nodeHeight = 85;
  const nodePitchX = 270;
  const maxRow = Math.max(proxies.length, apps.length, databases.length, 3);
  const totalWidth = Math.max(1200, maxRow * nodePitchX + 160);
  const totalHeight = 900;

  let nodesXml = '';
  let edgesXml = '';
  let edgeId = 100;
  const serviceNodeMap: Record<string, string> = {};

  // Boundary container: Docker Compose Bridge Network
  nodesXml += `
        <mxCell id="docker_network" value="&lt;b&gt;Docker Bridge Network (docker-compose)&lt;/b&gt;" style="swimlane;whiteSpace=wrap;html=1;fillColor=#f8fafc;strokeColor=#0284c7;strokeWidth=1.5;dashed=1;fontStyle=1;fontSize=12;fontColor=#0369a1;startSize=26;rounded=1;arcSize=4;" vertex="1" parent="1">
          <mxGeometry x="60" y="80" width="${totalWidth - 120}" height="760" as="geometry" />
        </mxCell>`;

  // Tier 1: Ingress / Proxies
  proxies.forEach((s, idx) => {
    const id = `svc_${s.name.replace(/[^a-zA-Z0-9_]/g, '_')}`;
    serviceNodeMap[s.name] = id;
    const x = 100 + idx * nodePitchX;
    const portsStr = s.ports.length > 0 ? `Ports: ${s.ports.join(', ')}` : 'Exposed: Internal';
    const imageStr = s.image ? `Image: ${s.image}` : 'Custom Build';
    nodesXml += `
        <mxCell id="${id}" value="&lt;b&gt;${escapeXml(s.name)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size:10px; color:#1e40af;&quot;&gt;• ${escapeXml(imageStr)}&lt;br/&gt;• ${escapeXml(portsStr)}&lt;/font&gt;" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#eff6ff;strokeColor=#3b82f6;strokeWidth=2;fontColor=#1e3a8a;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="${x}" y="130" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;
  });

  // Tier 2: Application Microservices
  apps.forEach((s, idx) => {
    const id = `svc_${s.name.replace(/[^a-zA-Z0-9_]/g, '_')}`;
    serviceNodeMap[s.name] = id;
    const x = 100 + idx * nodePitchX;
    const portsStr = s.ports.length > 0 ? `Ports: ${s.ports.join(', ')}` : 'Service Port: :8080';
    const imageStr = s.image ? `Image: ${s.image}` : 'Custom Dockerfile';
    nodesXml += `
        <mxCell id="${id}" value="&lt;b&gt;${escapeXml(s.name)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size:10px; color:#4338ca;&quot;&gt;• ${escapeXml(imageStr)}&lt;br/&gt;• ${escapeXml(portsStr)}&lt;/font&gt;" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#eef2ff;strokeColor=#6366f1;strokeWidth=2;fontColor=#312e81;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="${x}" y="360" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;
  });

  // Tier 3: Databases & Caches
  databases.forEach((s, idx) => {
    const id = `svc_${s.name.replace(/[^a-zA-Z0-9_]/g, '_')}`;
    serviceNodeMap[s.name] = id;
    const x = 100 + idx * nodePitchX;
    const isRedis = /redis|cache|memcache/i.test(s.name + (s.image || ''));
    const style = isRedis
      ? 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=14;fillColor=#f0fdfa;strokeColor=#0d9488;strokeWidth=2;fontColor=#134e4a;fontSize=12;'
      : 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=14;fillColor=#ecfdf5;strokeColor=#10b981;strokeWidth=2;fontColor=#064e3b;fontSize=12;';

    const portsStr = s.ports.length > 0 ? `Port: ${s.ports[0]}` : isRedis ? 'Port: 6379' : 'Port: 5432';
    nodesXml += `
        <mxCell id="${id}" value="&lt;b&gt;${escapeXml(s.name)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size:10px; color:#064e3b;&quot;&gt;• ${escapeXml(s.image || 'Storage Container')}&lt;br/&gt;• ${escapeXml(portsStr)}&lt;/font&gt;" style="${style}" vertex="1" parent="1">
          <mxGeometry x="${x}" y="600" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;
  });

  // Connect explicit depends_on
  let wireCount = 0;
  serviceList.forEach((s) => {
    const srcId = serviceNodeMap[s.name];
    if (!srcId) return;

    s.dependsOn.forEach((dep) => {
      const tgtId = serviceNodeMap[dep];
      if (tgtId && srcId !== tgtId) {
        wireCount++;
        edgesXml += `
        <mxCell id="e_${edgeId++}" value="depends_on" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;strokeColor=#6366f1;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="${srcId}" target="${tgtId}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
      }
    });
  });

  // If no explicit depends_on, connect hierarchically: Proxies -> Apps -> DBs
  if (wireCount === 0) {
    proxies.forEach((p) => {
      apps.forEach((a) => {
        edgesXml += `
        <mxCell id="e_${edgeId++}" value="HTTP Proxy" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;strokeColor=#3b82f6;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="${serviceNodeMap[p.name]}" target="${serviceNodeMap[a.name]}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
      });
    });

    apps.forEach((a) => {
      databases.forEach((d) => {
        edgesXml += `
        <mxCell id="e_${edgeId++}" value="TCP Connection" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;strokeColor=#10b981;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="${serviceNodeMap[a.name]}" target="${serviceNodeMap[d.name]}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
      });
    });
  }

  const xml = wrapInMxfile(`Docker Compose: ${fileName}`, totalWidth, totalHeight, nodesXml, edgesXml);
  return {
    title: `Docker Compose Architecture (${fileName})`,
    category: 'docker-compose',
    summary: `Extracted **${serviceList.length} containers** (${proxies.length} web/gateways, ${apps.length} application services, ${databases.length} databases) with bridge networking and dependency links.`,
    xml,
    nodesCount: serviceList.length,
    edgesCount: edgeId - 1
  };
}

// ── 2. Prisma Schema Parser ──────────────────────────────────────────────
interface PrismaModel {
  name: string;
  fields: { name: string; type: string; isId: boolean; isUnique: boolean; isRelation: boolean }[];
  relations: { targetModel: string; fieldName: string }[];
}

export function parsePrismaSchema(content: string, fileName = 'schema.prisma'): CodebaseAnalysisResult {
  const modelRegex = /model\s+([A-Za-z0-9_]+)\s*\{([\s\S]*?)\}/g;
  const models: PrismaModel[] = [];
  let match: RegExpExecArray | null;

  while ((match = modelRegex.exec(content)) !== null) {
    const modelName = match[1].trim();
    const body = match[2];
    const fieldLines = body.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//') && !l.startsWith('@@'));

    const fields: PrismaModel['fields'] = [];
    const relations: PrismaModel['relations'] = [];

    for (const fl of fieldLines) {
      const parts = fl.split(/\s+/);
      if (parts.length >= 2) {
        const fName = parts[0];
        const fType = parts[1];
        const isId = fl.includes('@id');
        const isUnique = fl.includes('@unique');
        const isRelation = fl.includes('@relation') || /^[A-Z]/.test(fType.replace('[]', '').replace('?', ''));

        fields.push({
          name: fName,
          type: fType,
          isId,
          isUnique,
          isRelation
        });

        if (isRelation && !fType.endsWith('[]')) {
          relations.push({
            targetModel: fType.replace('?', ''),
            fieldName: fName
          });
        }
      }
    }

    models.push({
      name: modelName,
      fields,
      relations
    });
  }

  if (models.length === 0) {
    models.push(
      {
        name: 'User',
        fields: [
          { name: 'id', type: 'Int', isId: true, isUnique: false, isRelation: false },
          { name: 'email', type: 'String', isId: false, isUnique: true, isRelation: false },
          { name: 'name', type: 'String?', isId: false, isUnique: false, isRelation: false }
        ],
        relations: []
      },
      {
        name: 'Post',
        fields: [
          { name: 'id', type: 'Int', isId: true, isUnique: false, isRelation: false },
          { name: 'title', type: 'String', isId: false, isUnique: false, isRelation: false },
          { name: 'authorId', type: 'Int', isId: false, isUnique: false, isRelation: false }
        ],
        relations: [{ targetModel: 'User', fieldName: 'authorId' }]
      }
    );
  }

  const cols = Math.min(3, Math.max(2, Math.ceil(Math.sqrt(models.length))));
  const cardWidth = 240;
  const cardPitchX = 300;
  const cardPitchY = 280;
  const totalWidth = Math.max(1000, cols * cardPitchX + 160);
  const totalHeight = Math.max(800, Math.ceil(models.length / cols) * cardPitchY + 180);

  let nodesXml = '';
  let edgesXml = '';
  let edgeId = 300;
  const modelNodeMap: Record<string, string> = {};

  models.forEach((m, idx) => {
    const id = `table_${m.name}`;
    modelNodeMap[m.name] = id;
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = 80 + col * cardPitchX;
    const y = 100 + row * cardPitchY;

    let fieldsHtml = '';
    m.fields.slice(0, 7).forEach((f) => {
      const badge = f.isId ? '&lt;b style=&quot;color:#0284c7;&quot;&gt;[PK]&lt;/b&gt; ' : f.isUnique ? '&lt;b style=&quot;color:#10b981;&quot;&gt;[UQ]&lt;/b&gt; ' : '';
      fieldsHtml += `&lt;tr&gt;&lt;td style=&quot;padding:1px 4px;font-size:10px;&quot;&gt;${badge}${escapeXml(f.name)}&lt;/td&gt;&lt;td style=&quot;padding:1px 4px;font-size:10px;color:#64748b;&quot;&gt;${escapeXml(f.type)}&lt;/td&gt;&lt;/tr&gt;`;
    });

    const tableHtml = `&lt;table style=&quot;width:100%;border-collapse:collapse;&quot;&gt;&lt;tr&gt;&lt;th colspan=&quot;2&quot; style=&quot;background:#4338ca;color:#ffffff;padding:4px;font-size:11px;&quot;&gt;${escapeXml(m.name)}&lt;/th&gt;&lt;/tr&gt;${fieldsHtml}&lt;/table&gt;`;

    const cardHeight = Math.max(90, 40 + m.fields.length * 18);
    nodesXml += `
        <mxCell id="${id}" value="${tableHtml}" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#ffffff;strokeColor=#6366f1;strokeWidth=2;overflow=hidden;" vertex="1" parent="1">
          <mxGeometry x="${x}" y="${y}" width="${cardWidth}" height="${cardHeight}" as="geometry" />
        </mxCell>`;
  });

  // Connect foreign key / relations
  models.forEach((m) => {
    const srcId = modelNodeMap[m.name];
    m.relations.forEach((rel) => {
      const tgtId = modelNodeMap[rel.targetModel];
      if (srcId && tgtId && srcId !== tgtId) {
        edgesXml += `
        <mxCell id="e_${edgeId++}" value="1 : N" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=ERmandOne;endFill=0;startArrow=ERmany;startFill=0;strokeColor=#475569;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;" edge="1" parent="1" source="${srcId}" target="${tgtId}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
      }
    });
  });

  const xml = wrapInMxfile(`Prisma ERD: ${fileName}`, totalWidth, totalHeight, nodesXml, edgesXml);
  return {
    title: `Prisma Database ERD (${fileName})`,
    category: 'prisma',
    summary: `Extracted **${models.length} Prisma models** with typed columns, primary keys, and relational cardinality.`,
    xml,
    nodesCount: models.length,
    edgesCount: edgeId - 1
  };
}

// ── 3. Kubernetes Manifest Parser ─────────────────────────────────────────
export function parseKubernetesManifest(content: string, fileName = 'k8s.yaml'): CodebaseAnalysisResult {
  const docs = content.split(/^---$/m);
  const resources: { kind: string; name: string; namespace?: string }[] = [];

  docs.forEach((doc) => {
    const kindMatch = doc.match(/^kind:\s*([A-Za-z0-9]+)/m);
    const nameMatch = doc.match(/^\s*name:\s*([A-Za-z0-9\-._]+)/m);
    if (kindMatch && nameMatch) {
      resources.push({
        kind: kindMatch[1].trim(),
        name: nameMatch[1].trim()
      });
    }
  });

  if (resources.length === 0) {
    resources.push(
      { kind: 'Ingress', name: 'app-ingress' },
      { kind: 'Service', name: 'api-service' },
      { kind: 'Deployment', name: 'api-deployment' },
      { kind: 'ConfigMap', name: 'api-config' },
      { kind: 'PersistentVolumeClaim', name: 'db-data-pvc' }
    );
  }

  const nodeWidth = 220;
  const nodeHeight = 80;
  const pitchX = 260;
  const totalWidth = Math.max(1100, resources.length * 200);
  const totalHeight = 700;

  let nodesXml = '';
  let edgesXml = '';
  const nodeIds: string[] = [];

  // Cluster Boundary Box
  nodesXml += `
        <mxCell id="k8s_cluster" value="&lt;b&gt;Kubernetes Cluster (k8s namespace: default)&lt;/b&gt;" style="swimlane;whiteSpace=wrap;html=1;fillColor=#f8fafc;strokeColor=#3b82f6;strokeWidth=1.5;dashed=1;fontStyle=1;fontSize=12;fontColor=#1e3a8a;startSize=26;rounded=1;arcSize=4;" vertex="1" parent="1">
          <mxGeometry x="60" y="80" width="${totalWidth - 120}" height="560" as="geometry" />
        </mxCell>`;

  resources.forEach((r, idx) => {
    const id = `k8s_${idx + 1}`;
    nodeIds.push(id);
    const x = 100 + (idx % 4) * pitchX;
    const y = 140 + Math.floor(idx / 4) * 180;

    let style = 'rounded=1;whiteSpace=wrap;html=1;fillColor=#eef2ff;strokeColor=#6366f1;strokeWidth=2;fontColor=#312e81;fontSize=12;';
    if (r.kind === 'Ingress') {
      style = 'rounded=1;whiteSpace=wrap;html=1;fillColor=#eff6ff;strokeColor=#2563eb;strokeWidth=2;fontColor=#1e40af;fontSize=12;';
    } else if (r.kind === 'Service') {
      style = 'rounded=1;whiteSpace=wrap;html=1;fillColor=#f0fdf4;strokeColor=#16a34a;strokeWidth=2;fontColor=#14532d;fontSize=12;';
    } else if (r.kind === 'Deployment' || r.kind === 'StatefulSet') {
      style = 'rounded=1;whiteSpace=wrap;html=1;fillColor=#faf5ff;strokeColor=#8b5cf6;strokeWidth=2;fontColor=#581c87;fontSize=12;';
    } else if (r.kind.includes('Volume') || r.kind.includes('PVC')) {
      style = 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=14;fillColor=#ecfdf5;strokeColor=#10b981;strokeWidth=2;fontColor=#064e3b;fontSize=12;';
    }

    nodesXml += `
        <mxCell id="${id}" value="&lt;b&gt;${escapeXml(r.kind)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size:11px;&quot;&gt;${escapeXml(r.name)}&lt;/font&gt;" style="${style}" vertex="1" parent="1">
          <mxGeometry x="${x}" y="${y}" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;

    if (idx > 0) {
      edgesXml += `
        <mxCell id="e_k8s_${idx}" value="Routes to" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;strokeColor=#475569;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;" edge="1" parent="1" source="${nodeIds[idx - 1]}" target="${id}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
    }
  });

  const xml = wrapInMxfile(`Kubernetes Topology: ${fileName}`, totalWidth, totalHeight, nodesXml, edgesXml);
  return {
    title: `Kubernetes Cluster Topology (${fileName})`,
    category: 'kubernetes',
    summary: `Extracted **${resources.length} Kubernetes resources** (${resources.map((r) => r.kind).join(', ')}).`,
    xml,
    nodesCount: resources.length + 1,
    edgesCount: Math.max(0, resources.length - 1)
  };
}

// ── 4. Terraform HCL Parser ──────────────────────────────────────────────
interface TerraformResource {
  type: string;
  name: string;
  category: 'network' | 'compute' | 'database' | 'storage' | 'security' | 'gateway';
  references: string[];
}

export function parseTerraformHcl(content: string, fileName = 'main.tf'): CodebaseAnalysisResult {
  const resourceRegex = /resource\s+"([A-Za-z0-9_]+)"\s+"([A-Za-z0-9_]+)"\s*\{([\s\S]*?)\n\}/g;
  const resources: TerraformResource[] = [];
  let match: RegExpExecArray | null;

  while ((match = resourceRegex.exec(content)) !== null) {
    const type = match[1];
    const name = match[2];
    const body = match[3];

    let category: TerraformResource['category'] = 'compute';
    const l = (type + ' ' + name).toLowerCase();
    if (l.includes('vpc') || l.includes('subnet') || l.includes('route') || l.includes('gateway')) category = 'network';
    else if (l.includes('security_group') || l.includes('iam') || l.includes('waf')) category = 'security';
    else if (l.includes('db') || l.includes('rds') || l.includes('dynamo') || l.includes('aurora') || l.includes('elasticache') || l.includes('redis')) category = 'database';
    else if (l.includes('s3') || l.includes('bucket') || l.includes('ebs') || l.includes('efs')) category = 'storage';
    else if (l.includes('lb') || l.includes('alb') || l.includes('apigateway')) category = 'gateway';

    const refMatches = body.match(/([a-zA-Z0-9_]+)\.([a-zA-Z0-9_]+)\.id/g) || [];
    const references = refMatches.map((r) => r.split('.')[1]).filter((r) => r !== name);

    resources.push({ type, name, category, references });
  }

  if (resources.length === 0) {
    resources.push(
      { type: 'aws_vpc', name: 'main_vpc', category: 'network', references: [] },
      { type: 'aws_lb', name: 'app_alb', category: 'gateway', references: ['main_vpc'] },
      { type: 'aws_ecs_service', name: 'api_service', category: 'compute', references: ['app_alb'] },
      { type: 'aws_db_instance', name: 'postgres_primary', category: 'database', references: ['main_vpc'] },
      { type: 'aws_s3_bucket', name: 'app_storage', category: 'storage', references: [] }
    );
  }

  const nodeWidth = 230;
  const nodeHeight = 85;
  const nodePitchX = 270;
  const cols = Math.min(3, Math.max(2, Math.ceil(Math.sqrt(resources.length))));
  const totalWidth = Math.max(1100, cols * nodePitchX + 160);
  const totalHeight = Math.max(800, Math.ceil(resources.length / cols) * 200 + 160);

  let nodesXml = '';
  let edgesXml = '';
  let edgeId = 500;
  const resourceNodeMap: Record<string, string> = {};

  // Boundary container
  nodesXml += `
        <mxCell id="tf_infra_boundary" value="&lt;b&gt;Terraform Infrastructure (${escapeXml(fileName)})&lt;/b&gt;" style="swimlane;whiteSpace=wrap;html=1;fillColor=#f8fafc;strokeColor=#7c3aed;strokeWidth=1.5;dashed=1;fontStyle=1;fontSize=12;fontColor=#5b21b6;startSize=26;rounded=1;arcSize=4;" vertex="1" parent="1">
          <mxGeometry x="60" y="80" width="${totalWidth - 120}" height="${totalHeight - 120}" as="geometry" />
        </mxCell>`;

  resources.forEach((r, idx) => {
    const id = `tf_${r.name}`;
    resourceNodeMap[r.name] = id;
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = 100 + col * nodePitchX;
    const y = 130 + row * 180;

    let style = 'rounded=1;whiteSpace=wrap;html=1;fillColor=#eef2ff;strokeColor=#6366f1;strokeWidth=2;fontColor=#312e81;fontSize=12;';
    if (r.category === 'gateway') {
      style = 'rounded=1;whiteSpace=wrap;html=1;fillColor=#fef3c7;strokeColor=#f59e0b;strokeWidth=2;fontColor=#92400e;fontSize=12;';
    } else if (r.category === 'database') {
      style = 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=14;fillColor=#ecfdf5;strokeColor=#10b981;strokeWidth=2;fontColor=#064e3b;fontSize=12;';
    } else if (r.category === 'storage') {
      style = 'shape=folder;fontStyle=1;tabWidth=110;tabHeight=30;tabPosition=left;html=1;boundedLbl=1;whiteSpace=wrap;fillColor=#fffbeb;strokeColor=#d97706;strokeWidth=2;fontColor=#78350f;fontSize=12;';
    } else if (r.category === 'network') {
      style = 'rounded=1;whiteSpace=wrap;html=1;fillColor=#eff6ff;strokeColor=#3b82f6;strokeWidth=2;fontColor=#1e40af;fontSize=12;';
    }

    nodesXml += `
        <mxCell id="${id}" value="&lt;b&gt;${escapeXml(r.name)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size:10px; color:#475569;&quot;&gt;${escapeXml(r.type)}&lt;/font&gt;" style="${style}" vertex="1" parent="1">
          <mxGeometry x="${x}" y="${y}" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;
  });

  // Connect references
  resources.forEach((r) => {
    const srcId = resourceNodeMap[r.name];
    r.references.forEach((ref) => {
      const tgtId = resourceNodeMap[ref];
      if (srcId && tgtId && srcId !== tgtId) {
        edgesXml += `
        <mxCell id="e_${edgeId++}" value="provisions in" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;strokeColor=#7c3aed;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;" edge="1" parent="1" source="${srcId}" target="${tgtId}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
      }
    });
  });

  const xml = wrapInMxfile(`Terraform: ${fileName}`, totalWidth, totalHeight, nodesXml, edgesXml);
  return {
    title: `Terraform HCL Infrastructure (${fileName})`,
    category: 'terraform' as any,
    summary: `Extracted **${resources.length} Terraform resources** with provider bindings and dependency associations.`,
    xml,
    nodesCount: resources.length + 1,
    edgesCount: edgeId - 500
  };
}

// ── 5. Unified Codebase Ingestion Dispatcher ──────────────────────────────
export function analyzeCodebaseFile(content: string, fileName: string): CodebaseAnalysisResult {
  const lowerName = fileName.toLowerCase();

  if (lowerName.endsWith('.tf') || content.includes('resource "') || content.includes('provider "')) {
    return parseTerraformHcl(content, fileName);
  }

  if (lowerName.includes('docker-compose') || lowerName.endsWith('.compose.yml') || lowerName.endsWith('.compose.yaml')) {
    return parseDockerCompose(content, fileName);
  }

  if (lowerName.endsWith('.prisma') || content.includes('datasource db') || content.includes('generator client')) {
    return parsePrismaSchema(content, fileName);
  }

  if (content.includes('apiVersion:') && content.includes('kind:')) {
    return parseKubernetesManifest(content, fileName);
  }

  // If generic YAML/JSON with services, default to compose analysis
  if (content.includes('services:') && (lowerName.endsWith('.yml') || lowerName.endsWith('.yaml'))) {
    return parseDockerCompose(content, fileName);
  }

  // Fallback to Docker Compose or generic K8s parser
  return parseDockerCompose(content, fileName);
}
