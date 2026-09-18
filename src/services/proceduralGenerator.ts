/**
 * Universal Natural Language Architecture Compiler & Dynamic Diagram Generator.
 * Parses multi-layer architectures, pipelines, microservices, database schemas,
 * and entity flows into fully connected, beautifully styled Draw.io XML diagrams.
 */
export function generateProceduralDiagram(prompt: string): { xml: string; description: string } {
  const cleanPrompt = prompt.trim();
  
  // Extract overall diagram title
  let diagramTitle = 'System Architecture';
  const titleMatch = cleanPrompt.match(/^(?:create|draw|design|build|generate|make)?\s*([A-Za-z0-9_\-\s]{3,35}?)(?::|--|\s+architecture|\s+diagram|\s+flow|\s+pipeline)/i);
  if (titleMatch && titleMatch[1].trim().length > 2) {
    diagramTitle = titleMatch[1].trim() + ' Architecture';
  } else {
    const firstColon = cleanPrompt.indexOf(':');
    if (firstColon > 3 && firstColon < 45) {
      diagramTitle = cleanPrompt.slice(0, firstColon).replace(/^(create|draw|design|build)\s+/i, '').trim();
    }
  }

  // Check if prompt describes a multi-layer / tiered architecture (e.g. "Layer 1 ... Layer 2 ... Layer 3")
  const layerMatches = [...cleanPrompt.matchAll(/(?:Layer|Tier|Stage|Phase|Level)\s*(\d+|[A-ZIVX]+)[:\s\-]+([^,;\(\)]+)(?:\(([^)]+)\)|([^,;]+(?:->[^,;]+)?))/gi)];

  if (layerMatches.length >= 2) {
    return generateLayeredArchitectureDiagram(diagramTitle, layerMatches);
  }

  // Check if prompt describes a linear pipeline (e.g. "A -> B -> C -> D")
  if (cleanPrompt.includes('->') || cleanPrompt.includes('-->') || cleanPrompt.includes('==>')) {
    return generatePipelineDiagram(diagramTitle, cleanPrompt);
  }

  // General Component Diagram
  return generateComponentArchitectureDiagram(diagramTitle, cleanPrompt);
}

interface LayerParsed {
  layerNumber: string;
  title: string;
  nodes: string[];
  subPipelines?: { from: string[]; to: string }[];
}

function generateLayeredArchitectureDiagram(
  mainTitle: string,
  layerMatches: RegExpMatchArray[]
): { xml: string; description: string } {
  const layers: LayerParsed[] = [];

  layerMatches.forEach((m) => {
    const num = m[1].trim();
    const layerName = m[2].trim();
    const innerContent = (m[3] || m[4] || '').trim();

    const nodes: string[] = [];
    const subPipelines: { from: string[]; to: string }[] = [];

    if (innerContent.includes('->')) {
      const parts = innerContent.split('->').map((p) => p.trim()).filter(Boolean);
      if (parts.length >= 2) {
        const fromItems = parts[0].split(',').map((s) => s.trim()).filter(Boolean);
        const toTarget = parts[1].trim();
        fromItems.forEach((f) => nodes.push(f));
        nodes.push(toTarget);
        subPipelines.push({ from: fromItems, to: toTarget });
      } else {
        parts.forEach((p) => nodes.push(p));
      }
    } else if (innerContent.includes(',')) {
      innerContent.split(',').forEach((item) => {
        const cleaned = item.replace(/^(and|with|including|such as)\s+/i, '').trim();
        if (cleaned) nodes.push(cleaned);
      });
    } else if (innerContent) {
      nodes.push(innerContent);
    } else {
      nodes.push(layerName);
    }

    layers.push({
      layerNumber: num,
      title: `Layer ${num}: ${layerName}`,
      nodes: nodes.length > 0 ? nodes : [layerName],
      subPipelines
    });
  });

  const maxNodesInLayer = Math.max(...layers.map((l) => l.nodes.length), 3);
  const nodeWidth = 170;
  const nodePitchX = 220;
  const layerWidth = Math.max(900, maxNodesInLayer * nodePitchX + 80);
  const layerHeight = 150;
  const layerPitchY = 210;
  const totalHeight = 80 + layers.length * layerPitchY + 60;
  const totalWidth = layerWidth + 80;

  let nodesXml = '';
  let edgesXml = '';
  let cellIdCounter = 10;

  const layerNodeIds: Record<number, string[]> = {};

  layers.forEach((layer, layerIdx) => {
    const layerBoxId = `layer_box_${layerIdx + 1}`;
    const layerY = 80 + layerIdx * layerPitchY;
    layerNodeIds[layerIdx] = [];

    // Layer container swimlane
    nodesXml += `
        <mxCell id="${layerBoxId}" value="&lt;b&gt;${escapeXml(layer.title)}&lt;/b&gt;" style="swimlane;whiteSpace=wrap;html=1;fillColor=#f8fafc;strokeColor=#cbd5e1;strokeWidth=1.5;fontStyle=1;fontSize=12;fontColor=#1e293b;rounded=1;arcSize=3;startSize=28;collapsible=0;" vertex="1" parent="1">
          <mxGeometry x="40" y="${layerY}" width="${layerWidth}" height="${layerHeight}" as="geometry" />
        </mxCell>`;

    const count = layer.nodes.length;
    const startX = Math.max(60, 40 + Math.round((layerWidth - count * nodePitchX) / 2));

    layer.nodes.forEach((nodeName, nodeIdx) => {
      const nodeId = `node_${cellIdCounter++}`;
      layerNodeIds[layerIdx].push(nodeId);

      const nodeX = startX + nodeIdx * nodePitchX;
      const nodeY = layerY + 50;

      const style = getNodeStyle(nodeName, layerIdx);

      nodesXml += `
        <mxCell id="${nodeId}" value="${escapeXml(nodeName)}" style="${style}" vertex="1" parent="1">
          <mxGeometry x="${nodeX}" y="${nodeY}" width="${nodeWidth}" height="65" as="geometry" />
        </mxCell>`;
    });

    // Sub-pipelines within layer (e.g. Sensors -> Sensor Acquisition Unit)
    if (layer.subPipelines && layer.subPipelines.length > 0) {
      layer.subPipelines.forEach((sp) => {
        const targetIdx = layer.nodes.findIndex((n) => n === sp.to);
        if (targetIdx !== -1) {
          const targetId = layerNodeIds[layerIdx][targetIdx];
          sp.from.forEach((fromName) => {
            const fromIdx = layer.nodes.findIndex((n) => n === fromName);
            if (fromIdx !== -1 && fromIdx !== targetIdx) {
              const fromId = layerNodeIds[layerIdx][fromIdx];
              edgesXml += `
        <mxCell id="e_sub_${cellIdCounter++}" value="" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=#64748b;strokeWidth=2;exitX=1;exitY=0.5;exitPerimeter=0;entryX=0;entryY=0.5;entryPerimeter=0;" edge="1" parent="1" source="${fromId}" target="${targetId}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
            }
          });
        }
      });
    }
  });

  // Inter-layer directional connections
  for (let l = 0; l < layers.length - 1; l++) {
    const currentLayerNodes = layerNodeIds[l];
    const nextLayerNodes = layerNodeIds[l + 1];

    if (currentLayerNodes.length > 0 && nextLayerNodes.length > 0) {
      // Connect last node of current layer to first node of next layer
      const sourceId = currentLayerNodes[currentLayerNodes.length - 1] || currentLayerNodes[0];
      const targetId = nextLayerNodes[0];

      edgesXml += `
        <mxCell id="e_layer_${l + 1}_${l + 2}" value="Flow &amp; Context" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=#2563eb;strokeWidth=2;fontSize=11;labelBackgroundColor=#ffffff;labelBorderColor=none;fontColor=#1e40af;fontStyle=1;exitX=0.5;exitY=1;exitPerimeter=0;entryX=0.5;entryY=0;entryPerimeter=0;" edge="1" parent="1" source="${sourceId}" target="${targetId}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;

      // If multiple central hubs exist, connect them too (bottom→top)
      if (currentLayerNodes.length > 1 && nextLayerNodes.length > 1) {
        const midSrc = currentLayerNodes[Math.floor(currentLayerNodes.length / 2)];
        const midTgt = nextLayerNodes[Math.floor(nextLayerNodes.length / 2)];
        if (midSrc !== sourceId && midTgt !== targetId) {
          edgesXml += `
        <mxCell id="e_layer_mid_${l + 1}" value="" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=#475569;strokeWidth=1.5;exitX=0.5;exitY=1;exitPerimeter=0;entryX=0.5;entryY=0;entryPerimeter=0;" edge="1" parent="1" source="${midSrc}" target="${midTgt}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
        }
      }
    }
  }

  const xml = wrapInMxfile(mainTitle, totalWidth, totalHeight, nodesXml, edgesXml);
  return {
    xml,
    description: `Generated **${mainTitle}** with ${layers.length} structured layers and directional data flow.`
  };
}

function generatePipelineDiagram(mainTitle: string, cleanPrompt: string): { xml: string; description: string } {
  const steps = cleanPrompt
    .split(/(?:->|-->|==>)/)
    .map((s) => s.replace(/^(create|draw|design|build|pipeline)\s*/i, '').trim())
    .filter(Boolean);

  const nodeWidth = 170;
  const nodeHeight = 65;
  const pitchX = 230;
  const totalWidth = Math.max(900, steps.length * pitchX + 120);
  const totalHeight = 360;

  let nodesXml = '';
  let edgesXml = '';
  const nodeIds: string[] = [];

  steps.forEach((step, idx) => {
    const id = `node_pipe_${idx + 1}`;
    nodeIds.push(id);
    const x = 60 + idx * pitchX;
    const y = 140;
    const style = getNodeStyle(step, idx);

    nodesXml += `
        <mxCell id="${id}" value="${escapeXml(step)}" style="${style}" vertex="1" parent="1">
          <mxGeometry x="${x}" y="${y}" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;

    if (idx > 0) {
      const prevId = nodeIds[idx - 1];
      edgesXml += `
        <mxCell id="e_p_${idx}" value="" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=#2563eb;strokeWidth=2;exitX=1;exitY=0.5;exitPerimeter=0;entryX=0;entryY=0.5;entryPerimeter=0;" edge="1" parent="1" source="${prevId}" target="${id}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
    }
  });

  const xml = wrapInMxfile(mainTitle, totalWidth, totalHeight, nodesXml, edgesXml);
  return {
    xml,
    description: `Generated **${mainTitle}** pipeline with ${steps.length} sequential processing stages.`
  };
}

function generateComponentArchitectureDiagram(mainTitle: string, cleanPrompt: string): { xml: string; description: string } {
  let items = cleanPrompt
    .split(/[,;\n]/)
    .map((s) => s.replace(/^(and|with|then|create|draw|design|build|generate|make)\s+(an?|the)?\s*/i, '').trim())
    .filter(Boolean);

  if (items.length < 2) {
    items = cleanPrompt.split(/\s+(?:with|and|using|then)\s+/i).map((w) => w.trim()).filter(Boolean);
  }

  if (items.length < 2) {
    items = getDomainComponents(cleanPrompt, mainTitle);
  }

  const cols = items.length > 4 ? Math.ceil(items.length / 2) : items.length;
  const isMultiRow = items.length > 4;
  const nodeWidth = 170;
  const nodePitchX = 230;
  const totalWidth = Math.max(900, cols * nodePitchX + 120);
  const totalHeight = isMultiRow ? 480 : 320;

  let nodesXml = '';
  let edgesXml = '';
  const nodeIds: string[] = [];

  items.forEach((item, idx) => {
    const id = `node_comp_${idx + 1}`;
    nodeIds.push(id);
    const col = idx % cols;
    const row = Math.floor(idx / cols);

    const x = 60 + col * nodePitchX;
    const y = 100 + row * 180;
    const style = getNodeStyle(item, idx);

    nodesXml += `
        <mxCell id="${id}" value="${escapeXml(item)}" style="${style}" vertex="1" parent="1">
          <mxGeometry x="${x}" y="${y}" width="${nodeWidth}" height="65" as="geometry" />
        </mxCell>`;

    if (idx > 0) {
      const prevId = nodeIds[idx - 1];
      edgesXml += `
        <mxCell id="e_c_${idx}" value="" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=#475569;strokeWidth=2;exitX=1;exitY=0.5;exitPerimeter=0;entryX=0;entryY=0.5;entryPerimeter=0;" edge="1" parent="1" source="${prevId}" target="${id}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
    }
  });

  const xml = wrapInMxfile(mainTitle, totalWidth, totalHeight, nodesXml, edgesXml);
  return {
    xml,
    description: `Generated **${mainTitle}** diagram with ${items.length} connected architectural components.`
  };
}

function getNodeStyle(name: string, layerIndex = 0): string {
  const lower = name.toLowerCase();

  // Database / Storage
  if (/database|db|sql|store|storage|s3|redis|postgres|mongo|dynamo|bucket/i.test(lower)) {
    return 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=15;fillColor=#ecfdf5;strokeColor=#10b981;strokeWidth=2;fontColor=#064e3b;fontSize=12;fontStyle=1;';
  }

  // Sensors / IoT / Stream / Queue
  if (/sensor|sensing|tds|turbidity|ph|orp|temp|kafka|queue|stream|sqs|event/i.test(lower)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#fef3c7;strokeColor=#f59e0b;strokeWidth=2;fontColor=#78350f;fontSize=12;fontStyle=1;';
  }

  // Decision / Evaluation / Router
  if (/decision|router|evaluat|filter|check|switch|rule/i.test(lower)) {
    return 'rhombus;whiteSpace=wrap;html=1;fillColor=#fff7ed;strokeColor=#ea580c;strokeWidth=2;fontColor=#7c2d12;fontSize=12;fontStyle=1;';
  }

  // Security / Auth / Controller / Brain
  if (/auth|security|controller|embedded|brain|guard|key/i.test(lower)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#faf5ff;strokeColor=#a855f7;strokeWidth=2;fontColor=#581c87;fontSize=12;fontStyle=1;';
  }

  // Compute / Processing / Worker
  if (/compute|process|service|worker|engine|lambda|function/i.test(lower)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#f0fdf4;strokeColor=#22c55e;strokeWidth=2;fontColor=#14532d;fontSize=12;fontStyle=1;';
  }

  // Input / Client / Context / Source (Blue)
  if (layerIndex === 0 || /input|source|client|user|location|gps|context|ui/i.test(lower)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#eff6ff;strokeColor=#3b82f6;strokeWidth=2;fontColor=#1e3a8a;fontSize=12;fontStyle=1;';
  }

  // Default clean Draw.io card
  return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#f8fafc;strokeColor=#64748b;strokeWidth=2;fontColor=#0f172a;fontSize=12;fontStyle=1;';
}

function wrapInMxfile(title: string, width: number, height: number, nodesXml: string, edgesXml: string): string {
  return `<mxfile host="app.diagrams.net">
  <diagram id="generated_diagram" name="Page-1">
    <mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${width}" pageHeight="${height}" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <mxCell id="frame_title" value="&lt;b&gt;${escapeXml(title)}&lt;/b&gt;" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;whiteSpace=wrap;rounded=0;fontSize=16;fontColor=#0f172a;fontStyle=1;" vertex="1" parent="1">
          <mxGeometry x="40" y="25" width="500" height="30" as="geometry" />
        </mxCell>
        ${nodesXml}
        ${edgesXml}
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`;
}

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getDomainComponents(prompt: string, title: string): string[] {
  const p = (prompt + ' ' + title).toLowerCase();

  if (p.includes('librar') || p.includes('book')) {
    return [
      'Student & Faculty Web Portal',
      'API Gateway & Auth Service',
      'Catalog & Search Engine',
      'Book Borrowing & Return Manager',
      'Fines & Overdue Billing',
      'Library Inventory Database (PostgreSQL)',
      'Notification Service (Email/SMS)'
    ];
  }

  if (p.includes('hospital') || p.includes('health') || p.includes('clinic') || p.includes('patient')) {
    return [
      'Patient & Doctor Portal / App',
      'Healthcare API Gateway',
      'Electronic Health Records (EHR)',
      'Appointment Scheduling Service',
      'Pharmacy & Lab Diagnostic Engine',
      'HIPAA-Compliant Patient Database',
      'Audit & Medical Compliance Logs'
    ];
  }

  if (p.includes('e-com') || p.includes('ecommerce') || p.includes('shop') || p.includes('store') || p.includes('retail')) {
    return [
      'Web / Mobile Shopper Storefront',
      'Cloudflare CDN & API Gateway',
      'Product Catalog & Search Engine',
      'Shopping Cart & Checkout Service',
      'Payment Gateway (Stripe/PayPal)',
      'Order & Inventory Database',
      'Order Tracking & Notification Engine'
    ];
  }

  if (p.includes('bank') || p.includes('fintech') || p.includes('payment') || p.includes('wallet')) {
    return [
      'Mobile Banking App (iOS / Android)',
      'Secure Gateway & 2FA Auth',
      'Account & Ledger Service',
      'Fraud Detection & Risk Engine',
      'Payment & Fund Transfer Service',
      'Core Banking SQL Database',
      'Regulatory Compliance & Audit Log'
    ];
  }

  if (p.includes('food') || p.includes('restaurant') || p.includes('deliver')) {
    return [
      'Customer App & Restaurant Dashboard',
      'Load Balancer & API Gateway',
      'Menu & Restaurant Catalog',
      'Order Dispatch & Routing Engine',
      'Realtime Driver GPS Tracking (WebSockets)',
      'Transactional Database (PostgreSQL)',
      'Push Notification & SMS Alerts'
    ];
  }

  if (p.includes('iot') || p.includes('sensor') || p.includes('water') || p.includes('smart') || p.includes('telemetr')) {
    return [
      'Edge Sensors & Hardware Probes',
      'MQTT Broker / Ingestion Gateway',
      'Stream Processing & Filter Engine',
      'Anomaly Detection & Rules Engine',
      'Time-Series Database (InfluxDB)',
      'Real-Time Telemetry Dashboard'
    ];
  }

  if (p.includes('school') || p.includes('college') || p.includes('student') || p.includes('educat')) {
    return [
      'Student & Teacher Web Portal',
      'Identity & Access Management (SSO)',
      'Course & Attendance Management',
      'Exam & Grading Evaluation Engine',
      'Fee Collection & Payment System',
      'Academic Records Database',
      'Parent Alert & Communication Service'
    ];
  }

  if (p.includes('chat') || p.includes('messag') || p.includes('social')) {
    return [
      'Mobile / Web Chat Client',
      'WebSocket Realtime Gateway',
      'Chat Session & Presence Service',
      'Feed & Message Routing Engine',
      'Message Archive & Media Store (S3)',
      'NoSQL Chat History (Cassandra/Redis)',
      'Push Notification Service'
    ];
  }

  // Default clean layered system
  return [
    'Client / Frontend Ingestion',
    'API Gateway & Auth Service',
    'Core Business Logic Engine',
    'Primary Transactional Database',
    'Cache & In-Memory Store (Redis)',
    'Event Bus & Notification Service'
  ];
}
