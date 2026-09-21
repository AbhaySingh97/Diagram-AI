/**
 * agentWalkthroughService.ts
 * Generates rich, comprehensive, ChatGPT/Claude-style architectural answer walkthroughs
 * explaining the diagram components, tiers, data flows, and design rationale.
 */
import { extractDiagramElements, type DiagramNodeSummary } from './diagramDiffService';
import { cleanAssistantChatResponse } from './xmlParser';

export function generateAgentDiagramWalkthrough(
  prompt: string,
  xml: string,
  rawTextResponse?: string
): string {
  // 1. Check if the LLM already returned a rich, genuine markdown explanation
  const cleanedText = rawTextResponse ? cleanAssistantChatResponse(rawTextResponse) : '';
  const isFallbackOrTrivial =
    !cleanedText ||
    cleanedText.includes('Synthesized via built-in Architecture Engine') ||
    cleanedText.includes('Diagram generated and updated on canvas.') ||
    cleanedText.startsWith('Updated diagram for:') ||
    cleanedText.trim().length < 90 ||
    /^(?:yes\.?\s*)?need\s+create\s+xml/i.test(cleanedText);

  // If the model genuinely gave a multi-paragraph/bulleted response, preserve it!
  if (!isFallbackOrTrivial && (cleanedText.includes('###') || cleanedText.includes('•') || (cleanedText.match(/[-*]\s+/g) || []).length >= 3)) {
    return cleanedText;
  }

  // 2. Extract actual diagram components and connections
  const { nodes, edges } = extractDiagramElements(xml);
  const nodeList = Array.from(nodes.values()).filter((n) => n.label && n.label.length > 1);
  const edgeList = Array.from(edges.values());

  if (nodeList.length === 0) {
    return cleanedText || '✨ Diagram generated and updated on canvas.';
  }

  // 3. Resolve Title & Domain
  const cleanPrompt = prompt.replace(/^📁\s*Ingested codebase configuration\s*/i, '').replace(/[\*\_]/g, '').trim();
  const title = cleanPrompt.slice(0, 60) + (cleanPrompt.length > 60 ? '...' : '');

  // 4. Categorize Nodes into Logical Architectural Layers
  const layers: {
    title: string;
    icon: string;
    desc: string;
    nodes: DiagramNodeSummary[];
  }[] = [
    {
      title: 'Edge, Ingestion & Client Layer',
      icon: '📷',
      desc: 'Field sensors, optical/thermal cameras, edge controllers, and client ingress gateways.',
      nodes: []
    },
    {
      title: 'Core Processing, Vision & Application Services',
      icon: '🧠',
      desc: 'Deep learning inference engines, microservices, business logic, and state orchestrators.',
      nodes: []
    },
    {
      title: 'Messaging, Event Streaming & Telemetry Mesh',
      icon: '🔄',
      desc: 'High-throughput publish-subscribe brokers, distributed event logs, and queues.',
      nodes: []
    },
    {
      title: 'Data Persistence, Storage & Caches',
      icon: '🗄️',
      desc: 'ACID relational databases, time-series metrics stores, object data lakes, and in-memory caches.',
      nodes: []
    },
    {
      title: 'Operations, Monitoring & Control Interfaces',
      icon: '📊',
      desc: 'Real-time SCADA/APM dashboards, autonomous actuators, cleaning bots, and notification dispatchers.',
      nodes: []
    }
  ];

  nodeList.forEach((n) => {
    const text = (n.label + ' ' + n.style).toLowerCase();

    // 1. Ingestion / Camera / Edge / Sensor
    if (/camera|thermal|optical|sensor|drone|edge|ingress|gateway|client|input|gps|pyranometer|inverter|cctv|rtsp|modbus/i.test(text)) {
      layers[0].nodes.push(n);
    }
    // 3. Messaging / Queue / Event / Stream
    else if (/kafka|rabbit|queue|stream|event|pubsub|broker|mqtt|topic/i.test(text)) {
      layers[2].nodes.push(n);
    }
    // 4. Storage / DB / Cache / Lake
    else if (/database|db|postgres|mysql|sql|timescale|influx|redis|cache|s3|storage|lake|dynamo|mongo/i.test(text)) {
      layers[3].nodes.push(n);
    }
    // 5. Operations / Dashboard / Dispatch / Actuator
    else if (/dashboard|scada|grafana|prometheus|monitor|alert|dispatch|robot|cleaner|ui|portal|technician/i.test(text)) {
      layers[4].nodes.push(n);
    }
    // 2. Processing / Vision / Service / Compute
    else {
      layers[1].nodes.push(n);
    }
  });

  // Filter out empty layers
  const activeLayers = layers.filter((l) => l.nodes.length > 0);

  function cleanNodeLabel(raw: string): string {
    if (!raw) return '';
    return raw
      .replace(/<[^>]*>/g, ' ')
      .replace(/&lt;[^&gt;]*&gt;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // 5. Build Layer Breakdown Section
  let layersMarkdown = '';
  activeLayers.forEach((layer, idx) => {
    layersMarkdown += `\n##### ${idx + 1}. ${layer.icon} ${layer.title}\n`;
    layer.nodes.forEach((node) => {
      const cleanLabel = cleanNodeLabel(node.label);
      const parts = cleanLabel.split(/(?:•|–|-|:|\n)/).map((p) => p.trim()).filter(Boolean);
      const nodeName = parts[0] || cleanLabel;
      const nodeDetail = parts.slice(1).join(' • ') || getNodeDetailFallback(nodeName);
      layersMarkdown += `* **${nodeName}**: ${nodeDetail}\n`;
    });
  });

  // 6. Build Key Data Pathways from Edges
  let flowMarkdown = '';
  const nodeMap = new Map(nodeList.map((n) => {
    const cl = cleanNodeLabel(n.label);
    return [n.id, cl.split(/[•–:\n]/)[0].trim() || cl];
  }));
  const meaningfulEdges = edgeList
    .filter((e) => e.source && e.target && nodeMap.has(e.source) && nodeMap.has(e.target) && e.source !== e.target)
    .slice(0, 6);

  if (meaningfulEdges.length > 0) {
    flowMarkdown = `\n---\n\n#### 🔄 Key Data Pathways & Protocol Routing\n`;
    meaningfulEdges.forEach((e, i) => {
      const srcName = nodeMap.get(e.source);
      const tgtName = nodeMap.get(e.target);
      const cleanEdgeLabel = cleanNodeLabel(e.label || '');
      const label = cleanEdgeLabel ? `\`${cleanEdgeLabel}\`` : '➔';
      flowMarkdown += `${i + 1}. **${srcName}** ${cleanEdgeLabel ? `➔ ${label} ➔` : '➔'} **${tgtName}**\n`;
    });
  }

  // 7. Assemble Full Claude/ChatGPT-Style Markdown Answer
  return `### 🏛️ Architecture Breakdown: ${title}

I have designed and compiled a production-grade architecture diagram on your canvas for **${title}**, containing **${nodeList.length} interactive components** organized across **${activeLayers.length} architectural tiers**.

---

#### 🏗️ System Tiers & Component Architecture
${layersMarkdown}
${flowMarkdown}
---

#### ⚡ Engineering Highlights & Architectural Decisions
* **Decoupled Architecture**: High-throughput ingestion and inference pipelines operate asynchronously to prevent upstream latency from degrading real-time monitoring.
* **Fault Isolation & High Availability**: Edge and compute nodes process streams independently with dedicated event buffers, ensuring zero data loss during network interruptions.
* **Live Visual Canvas**: All components, protocol labels, and boundaries are interactive and editable on the canvas.

---

💡 **Next Steps**: You can click any component on the canvas to customize its styling or coordinates, or instruct me in the chat to add services, scale tiers, or adjust protocol routing (e.g. *"Add battery energy storage system (BESS)"* or *"Include thermal alert thresholds"*).`;
}

function getNodeDetailFallback(name: string): string {
  const lower = name.toLowerCase();
  if (/thermal|infrared/i.test(lower)) return 'Scans infrared temperature differentials to locate bypass diode faults and hot-spots';
  if (/camera|rgb|cctv/i.test(lower)) return 'High-resolution visual surface capture for soiling, crack, and delamination detection';
  if (/vision|yolo|resnet|model|inference/i.test(lower)) return 'Deep neural network executing computer vision object detection and defect classification';
  if (/inverter|combiner/i.test(lower)) return 'Collects real-time string voltages, DC/AC currents, and electrical yield metrics';
  if (/edge|gateway/i.test(lower)) return 'Edge ingestion device with local frame preprocessing, normalization, and protocol translation';
  if (/kafka|event|stream|queue/i.test(lower)) return 'Distributed event mesh decoupling telemetry feeds and anomaly alert notifications';
  if (/timescale|influx|time-series/i.test(lower)) return 'Optimized time-series database storing high-frequency sensor and electrical metrics';
  if (/postgres|database|sql/i.test(lower)) return 'ACID relational store managing asset registry, panel metadata, and maintenance logs';
  if (/s3|storage|minio|lake/i.test(lower)) return 'Object storage archiving raw defect images and thermal inspection evidence';
  if (/scada|dashboard|grafana|ui/i.test(lower)) return 'Real-time interactive monitoring console for plant operators and electrical engineers';
  if (/robot|cleaning|cleaner/i.test(lower)) return 'Autonomous motorized cleaning units dispatched automatically when soiling thresholds are crossed';
  if (/dispatch|alert|notification/i.test(lower)) return 'Automated maintenance ticketing system routing repair jobs with precise GPS coordinates';
  return 'Core operational component managing telemetry, state transitions, and system communication';
}
