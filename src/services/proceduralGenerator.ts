/**
 * Universal Natural Language Architecture Compiler & Dynamic Diagram Generator.
 * Parses multi-step pipelines, flowcharts, branching decisions, microservices, 
 * database schemas, and multi-tier architectures into 100% connected, beautifully styled Draw.io XML diagrams.
 */

export interface TierNode {
  name: string;
  description?: string;
}

export interface TierLayer {
  tierNumber: string;
  tierName: string;
  nodes: TierNode[];
}

export function sanitizePromptForCompilation(rawPrompt: string): { cleanPrompt: string; extractedTitle?: string } {
  let text = (rawPrompt || '').trim();
  let extractedTitle: string | undefined;

  // 1. If prompt has DOCUMENT CONTENT: --- ... ---, extract it
  const docContentMatch = text.match(/DOCUMENT CONTENT:\s*---+\s*([\s\S]*?)---+/i);
  const docTitleMatch = text.match(/(?:specification document|document):\s*["']([^"']+)["']/i);
  if (docTitleMatch) {
    extractedTitle = docTitleMatch[1].replace(/\.[^/.]+$/, '').trim();
  }
  if (docContentMatch && docContentMatch[1].trim().length > 10) {
    text = docContentMatch[1].trim();
  }

  // 2. Strip system prompt boilerplate and LLM directives if injected
  text = text.replace(/You are a Principal Enterprise Systems Architect[\s\S]*?(?:Your task:|DOCUMENT CONTENT:|$)/gi, '');
  text = text.replace(/The user has uploaded an architectural or technical specification document:[^\n]*/gi, '');
  text = text.replace(/MANDATORY 4-PHASE REASONING & COMPILATION PROTOCOL:[\s\S]*?(?:Part 2|### 📐|$)/gi, '');
  text = text.replace(/INSTRUCTIONS:[\s\S]*?(?:DOCUMENT CONTENT|###|$)/gi, '');
  text = text.replace(/CRITICAL COMPLEXITY DIRECTIVE[\s\S]*?(?:TWO-PHASE|MANDATORY|$)/gi, '');
  text = text.replace(/CRITICAL NON-GARBAGE MANDATE[\s\S]*?(?:### 🗺️|$)/gi, '');
  text = text.replace(/```(?:xml|drawio|html)?[\s\S]*?```/gi, '');
  text = text.replace(/#{1,4}\s*(?:Phase|Part)\s*\d+[:\s\S]*?(?=###|$)/gi, '');
  text = text.replace(/\n{3,}/g, '\n\n').trim();

  // 3. If empty after stripping, fall back to a safe summary
  if (!text || text.length < 5) {
    text = extractedTitle ? `${extractedTitle} System Architecture` : rawPrompt.trim();
  }

  return { cleanPrompt: text, extractedTitle };
}

export function generateProceduralDiagram(prompt: string, reasoningContext?: string): { xml: string; description: string } {
  const { cleanPrompt, extractedTitle } = sanitizePromptForCompilation(prompt);
  const fullText = reasoningContext ? `${cleanPrompt}\n\n${reasoningContext}` : cleanPrompt;

  // Extract overall diagram title
  let diagramTitle = extractedTitle || 'System Architecture';
  if (!extractedTitle) {
    const forMatch = cleanPrompt.match(
      /\b(?:for|of)\s+(?:an?\s+)?([^.\n]+?)(?:\.|\s+Use\b|\s+Start\b|\s+containing\b|:|$)/i
    );
    if (forMatch && forMatch[1].trim().length > 3) {
      const rawTitle = forMatch[1].trim();
      const firstClause = rawTitle.split(/[,;]|\band\b/)[0].trim();
      if (firstClause.length >= 8 && firstClause.length <= 45) {
        diagramTitle = firstClause;
      } else if (rawTitle.length <= 45) {
        diagramTitle = rawTitle;
      } else {
        const cut = rawTitle.slice(0, 45);
        const lastSpace = cut.lastIndexOf(' ');
        diagramTitle = cut.slice(0, lastSpace > 20 ? lastSpace : 45).trim();
      }
      if (!/diagram|process|flow|pipeline|architecture|system/i.test(diagramTitle)) {
        diagramTitle += ' System';
      }
    } else {
      const titleMatch = cleanPrompt.match(
        /^(?:create|draw|design|build|generate|make)?\s*([A-Za-z0-9_\-\s]{3,40}?)(?::|--|\s+architecture|\s+diagram|\s+process|\s+flow|\s+pipeline)/i
      );
      if (titleMatch && titleMatch[1].trim().length > 2 && !/^(?:a\s+professional|clean|an?\s+engineering)$/i.test(titleMatch[1].trim())) {
        diagramTitle = titleMatch[1].trim();
        if (!/diagram|process|flow|pipeline|architecture/i.test(diagramTitle)) {
          diagramTitle += ' Architecture';
        }
      } else {
        const firstColon = cleanPrompt.indexOf(':');
        if (firstColon > 3 && firstColon < 45) {
          diagramTitle = cleanPrompt.slice(0, firstColon).replace(/^(create|draw|design|build)\s+/i, '').trim();
        }
      }
    }
  }
  if (diagramTitle.length > 50) {
    diagramTitle = diagramTitle.slice(0, 50).replace(/\s+\S*$/, '');
  }

  // 0. Check for SQL DDL Schema (e.g. "CREATE TABLE users (...)\")\
  const sqlErd = parseSqlSchemaToDiagram(fullText);
  if (sqlErd) {
    return sqlErd;
  }

  // 0.5 NEW: Natural Language Graph Parser (comma + conjunction tokenizer)
  // Fires for any prompt that has ≥3 comma/conjunction-separated concepts.
  // This is the primary route for plain-language prompts like:
  //   "water quality sensor, then data collector, and then AI processor, leading to alert system"
  const nlGraph = parseNaturalLanguageToGraph(cleanPrompt, diagramTitle);
  if (nlGraph) {
    return nlGraph;
  }

  // 1. Check for Markdown Tiered Architecture in reasoning context or prompt (e.g. "Tier 1 – Clients", "Tier 2 – Microservices")
  const parsedTiers = parseMarkdownTiers(fullText);
  if (parsedTiers && parsedTiers.length >= 2) {
    return generateTieredArchitectureDiagram(diagramTitle, parsedTiers);
  }

  // 2. Check for Markdown Flowchart Steps (e.g. "1. **Start** – entry point", "2. **Input Graph**...", "4. **Triple-Loop**...")
  const parsedFlowchartSteps = parseMarkdownFlowchartSteps(fullText);
  if (parsedFlowchartSteps && parsedFlowchartSteps.length >= 2) {
    const isTopToBottom = /top[‑\s-]*to[‑\s-]*bottom|vertical|flowchart|algorithm/i.test(fullText) || !/horizontal|left to right/i.test(cleanPrompt);
    return generateFlowchartDiagram(diagramTitle, parsedFlowchartSteps, isTopToBottom);
  }

  // 3. Check for Step-by-Step / Pipeline / Sequential Process (e.g. "start with ... followed by ... branching into ...")
  const isSequentialProcess =
    /step-by-step|horizontal|left to right|pipeline|process flow|start with|connecting with|followed by|leading into|proceeding into|flowing through|passing into|branching into/i.test(
      cleanPrompt
    ) || cleanPrompt.includes('->') || cleanPrompt.includes('-->');

  if (isSequentialProcess) {
    const pipeline = parseSequentialProcess(cleanPrompt);
    if (pipeline.steps.length >= 2) {
      return generateSequentialProcessDiagram(diagramTitle, pipeline);
    }
  }

  // 4. Check if prompt describes a multi-layer / tiered architecture inline (e.g. "Tier 1: ... Tier 2: ...")
  const layerMatches = [
    ...cleanPrompt.matchAll(
      /(?:Layer|Tier|Level)\s*(\d+|[A-ZIVX]+)[:\s\-]+([^,;\(\)]+)(?:\(([^)]+)\)|([^,;]+(?:->[^,;]+)?))/gi
    )
  ];

  if (layerMatches.length >= 2) {
    return generateLayeredArchitectureDiagram(diagramTitle, layerMatches);
  }

  // 5. General Component Diagram
  return generateComponentArchitectureDiagram(diagramTitle, cleanPrompt);
}

function parseMarkdownFlowchartSteps(text: string): ParsedStep[] | null {
  const compSection = text.match(/(?:Key Components|Key Stages|Algorithm Steps|Steps|Stages)[:\s]*([\s\S]*?)(?=(?:###|\n\s*---\s*\n|\*\*Routing|$))/i);
  const targetText = compSection ? compSection[1] : text;

  const stepLines = targetText.split('\n').filter((l) => /^\s*(?:\d+[\.\)]|[-*•])\s+/.test(l));
  const steps: ParsedStep[] = [];

  for (const line of stepLines) {
    const clean = line.replace(/^\s*(?:\d+[\.\)]|[-*•])\s+/, '').trim();
    if (!clean || clean.startsWith('**Diagram') || clean.startsWith('###')) continue;

    // Match **Step Name** – Description or *Step Name*: Description or Step Name (Desc)
    const match = clean.match(/^(?:\*|_|\*\*)?([^*_–:—(]{2,60})(?:\*|_|\*\*)?\s*(?:[–:—\-]+|\()\s*(.+?)(?:\))?$/);
    if (match) {
      const name = match[1].trim();
      const desc = match[2].trim().replace(/\.$/, '');
      const isDecision = /loop|check|decision|eval|if|match|verify|condition|test/i.test(name);
      steps.push({ name, description: desc, isDecision });
    } else if (clean.length > 2) {
      const name = clean.replace(/[*_]/g, '').trim();
      const isDecision = /loop|check|decision|eval|if|match|verify|condition|test/i.test(name);
      steps.push({ name, isDecision });
    }
  }

  return steps.length >= 2 ? steps : null;
}

function generateFlowchartDiagram(
  mainTitle: string,
  steps: ParsedStep[],
  isTopToBottom = true
): { xml: string; description: string } {
  const nodeWidth = 200;
  const nodeHeight = 70;
  const pitch = isTopToBottom ? 130 : 260;
  const totalWidth = isTopToBottom ? 900 : Math.max(1000, steps.length * pitch + 160);
  const totalHeight = isTopToBottom ? Math.max(600, steps.length * pitch + 140) : 500;

  let nodesXml = '';
  let edgesXml = '';
  const nodeIds: string[] = [];

  const centerX = Math.round((totalWidth - nodeWidth) / 2);

  steps.forEach((step, idx) => {
    const id = `step_${idx + 1}`;
    nodeIds.push(id);

    const x = isTopToBottom ? centerX : 60 + idx * pitch;
    const y = isTopToBottom ? 80 + idx * pitch : 180;

    let style = 'rounded=1;whiteSpace=wrap;html=1;fillColor=#eff6ff;strokeColor=#3b82f6;strokeWidth=2;fontColor=#1e3a8a;fontSize=12;fontStyle=1;';
    const lower = step.name.toLowerCase();

    if (idx === 0 || /start|begin|input|entry/i.test(lower)) {
      style = 'rounded=1;arcSize=50;whiteSpace=wrap;html=1;fillColor=#dcfce7;strokeColor=#16a34a;strokeWidth=2;fontColor=#14532d;fontSize=12;fontStyle=1;';
    } else if (idx === steps.length - 1 || /end|result|exit|stop|output|return/i.test(lower)) {
      style = 'rounded=1;arcSize=50;whiteSpace=wrap;html=1;fillColor=#fee2e2;strokeColor=#dc2626;strokeWidth=2;fontColor=#7f1d1d;fontSize=12;fontStyle=1;';
    } else if (step.isDecision || /loop|check|decision|if|eval|verify/i.test(lower)) {
      style = 'rhombus;whiteSpace=wrap;html=1;fillColor=#fff7ed;strokeColor=#ea580c;strokeWidth=2;fontColor=#7c2d12;fontSize=11;fontStyle=1;';
    } else if (/database|store|matrix|table|index/i.test(lower)) {
      style = 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=15;fillColor=#ecfdf5;strokeColor=#10b981;strokeWidth=2;fontColor=#064e3b;fontSize=12;fontStyle=1;';
    }

    let label = `&lt;b&gt;${escapeXml(step.name)}&lt;/b&gt;`;
    if (step.description) {
      label += `&lt;br/&gt;&lt;font style=&quot;font-size: 10px; color: #64748b;&quot;&gt;${escapeXml(step.description)}&lt;/font&gt;`;
    }

    nodesXml += `
        <mxCell id="${id}" value="${label}" style="${style}" vertex="1" parent="1">
          <mxGeometry x="${x}" y="${y}" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;

    if (idx > 0) {
      const prevId = nodeIds[idx - 1];
      const prevStep = steps[idx - 1];
      const edgeLabel = prevStep.isDecision ? 'Yes / Next' : '';

      const exitEntry = isTopToBottom
        ? 'exitX=0.5;exitY=1;entryX=0.5;entryY=0;'
        : 'exitX=1;exitY=0.5;entryX=0;entryY=0.5;';

      edgesXml += `
        <mxCell id="e_${idx}" value="${escapeXml(edgeLabel)}" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=#475569;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;${exitEntry}" edge="1" parent="1" source="${prevId}" target="${id}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
    }
  });

  const xml = wrapInMxfile(mainTitle, totalWidth, totalHeight, nodesXml, edgesXml);
  return {
    xml,
    description: `Generated **${mainTitle}** flowchart with ${steps.length} connected steps and decision paths.`
  };
}

function parseMarkdownTiers(text: string): TierLayer[] | null {
  const tierRegex = /(?:###\s*)?(?:\d+\.\s*)?\*\*(?:Tier|Layer|Level)\s*(\d+|[A-ZIVX]+)\s*[:–\-—]\s*([^*]+)\*\*([\s\S]*?)(?=(?:(?:\d+\.\s*)?\*\*(?:Tier|Layer|Level)|###|\n\s*---\s*\n|$))/gi;
  const layers: TierLayer[] = [];
  let tm: RegExpExecArray | null;

  while ((tm = tierRegex.exec(text)) !== null) {
    const tierNum = tm[1].trim();
    const tierName = tm[2].trim();
    const body = tm[3].trim();

    const nodes: TierNode[] = [];
    const bulletLines = body.split('\n').filter((l) => /^\s*[-*•\d.]\s+/.test(l));

    for (const line of bulletLines) {
      const cleanLine = line.replace(/^\s*[-*•\d.]+\s+/, '').trim();
      // Match *Node Name* – Description or **Node Name**: Description or Node Name (Description)
      const nodeMatch = cleanLine.match(/^(?:\*|_|\*\*)?([^*_–:—(]{3,50})(?:\*|_|\*\*)?\s*(?:[–:—\-]+|\()\s*(.+?)(?:\))?$/);
      if (nodeMatch) {
        nodes.push({
          name: nodeMatch[1].trim(),
          description: nodeMatch[2].trim().replace(/\.$/, '')
        });
      } else if (cleanLine.length > 2 && !cleanLine.startsWith('**') && !cleanLine.startsWith('###')) {
        nodes.push({
          name: cleanLine.replace(/[*_]/g, '').trim()
        });
      }
    }

    if (nodes.length > 0) {
      layers.push({
        tierNumber: tierNum,
        tierName,
        nodes
      });
    }
  }

  return layers.length >= 2 ? layers : null;
}

function generateTieredArchitectureDiagram(
  mainTitle: string,
  layers: TierLayer[]
): { xml: string; description: string } {
  const nodeWidth = 200;
  const nodeHeight = 75;
  const nodePitchX = 250;
  const maxNodesInLayer = Math.max(...layers.map((l) => l.nodes.length), 2);
  const totalWidth = Math.max(1200, maxNodesInLayer * nodePitchX + 160);
  const layerPitchY = 170;
  const totalHeight = 90 + layers.length * layerPitchY + 80;

  let nodesXml = '';
  let edgesXml = '';
  let cellIdCounter = 10;
  const layerNodeIds: Record<number, string[]> = {};

  layers.forEach((layer, layerIdx) => {
    const layerY = 80 + layerIdx * layerPitchY;
    layerNodeIds[layerIdx] = [];

    // Add Layer Group / Header label
    const headerId = `tier_header_${layerIdx}`;
    nodesXml += `
        <mxCell id="${headerId}" value="&lt;font color=&quot;#64748b&quot;&gt;&lt;b&gt;TIER ${escapeXml(layer.tierNumber)}: ${escapeXml(layer.tierName.toUpperCase())}&lt;/b&gt;&lt;/font&gt;" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;whiteSpace=wrap;rounded=0;fontSize=11;fontStyle=1;" vertex="1" parent="1">
          <mxGeometry x="60" y="${layerY - 20}" width="400" height="20" as="geometry" />
        </mxCell>`;

    const count = layer.nodes.length;
    const startX = Math.max(60, Math.round((totalWidth - count * nodePitchX) / 2));

    layer.nodes.forEach((node, nodeIdx) => {
      const nodeId = `node_${cellIdCounter++}`;
      layerNodeIds[layerIdx].push(nodeId);

      const nodeX = startX + nodeIdx * nodePitchX;
      const nodeY = layerY + 10;
      const style = getNodeStyle(node.name, layerIdx);

      let nodeLabel = `&lt;b&gt;${escapeXml(node.name)}&lt;/b&gt;`;
      if (node.description) {
        nodeLabel += `&lt;br/&gt;&lt;font style=&quot;font-size: 10px; color: #64748b;&quot;&gt;${escapeXml(node.description)}&lt;/font&gt;`;
      }

      nodesXml += `
        <mxCell id="${nodeId}" value="${nodeLabel}" style="${style}" vertex="1" parent="1">
          <mxGeometry x="${nodeX}" y="${nodeY}" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;
    });
  });

  // Inter-layer smart connections (connect each layer to the next layer)
  for (let l = 0; l < layers.length - 1; l++) {
    const currentNodes = layerNodeIds[l];
    const nextNodes = layerNodeIds[l + 1];

    if (currentNodes.length > 0 && nextNodes.length > 0) {
      if (currentNodes.length === 1 && nextNodes.length > 1) {
        // 1 to Many: e.g. API Gateway to All Microservices
        const src = currentNodes[0];
        nextNodes.forEach((tgt, tIdx) => {
          edgesXml += `
        <mxCell id="e_layer_${l}_${tIdx}" value="" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=#64748b;strokeWidth=2;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="${src}" target="${tgt}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
        });
      } else if (currentNodes.length > 1 && nextNodes.length === 1) {
        // Many to 1: e.g. Portals to Single Web App / Gateway
        const tgt = nextNodes[0];
        currentNodes.forEach((src, sIdx) => {
          edgesXml += `
        <mxCell id="e_layer_${l}_${sIdx}" value="" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=#64748b;strokeWidth=2;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="${src}" target="${tgt}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
        });
      } else {
        // Parallel or M-to-N: connect corresponding or nearest
        const connectionsCount = Math.max(currentNodes.length, nextNodes.length);
        for (let i = 0; i < connectionsCount; i++) {
          const src = currentNodes[Math.min(i, currentNodes.length - 1)];
          const tgt = nextNodes[Math.min(i, nextNodes.length - 1)];
          edgesXml += `
        <mxCell id="e_layer_${l}_${i}" value="" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=#64748b;strokeWidth=2;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="${src}" target="${tgt}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
        }
      }
    }
  }

  const xml = wrapInMxfile(mainTitle, totalWidth, totalHeight, nodesXml, edgesXml);
  const totalNodesCount = layers.reduce((sum, l) => sum + l.nodes.length, 0);
  return {
    xml,
    description: `Generated **${mainTitle}** diagram with ${layers.length} tiers and ${totalNodesCount} connected components.`
  };
}

interface ParsedStep {
  name: string;
  description?: string;
  subItems?: string[];
  isDecision?: boolean;
  isStart?: boolean;
  isEnd?: boolean;
  badge?: string;
  shapeType?: 'rounded' | 'rhombus' | 'cylinder' | 'pill';
}

interface ParsedBranch {
  name: string;
  description?: string;
  subItems?: string[];
  condition: string;
  type: 'success' | 'danger' | 'neutral';
}

interface ParsedProcess {
  steps: ParsedStep[];
  branches: ParsedBranch[];
  sinkNode?: ParsedStep;
  isHorizontal: boolean;
}

function cleanNodeTitle(text: string): string {
  if (!text) return '';
  let clean = text
    .replace(/^(?:create|draw|design|build|start with|start from a|followed by|leading into)\s+/i, '')
    .replace(/^(?:dark-blue|rounded|process boxes|main pipeline:?)\s+/i, '')
    .replace(/^(?:Step|Stage|Phase)\s*\d+[:\s\-]*/i, '')
    .replace(/^\d+[\.\)]\s*/, '')
    .replace(/[,\s;:\-]+$/g, '')
    .trim();

  // If title is too long (> 35 chars), trim cleanly at word boundary
  if (clean.length > 35) {
    const cut = clean.slice(0, 35);
    const lastSpace = cut.lastIndexOf(' ');
    if (lastSpace > 12) {
      clean = cut.slice(0, lastSpace);
    } else {
      clean = cut;
    }
  }

  return clean;
}

function extractSubItems(text: string): string[] {
  if (!text) return [];
  const rawParts = text.split(/(?:[,;]|\band\s+)/);
  const items: string[] = [];

  for (const part of rawParts) {
    let clean = part.replace(/^[-*•\s]+|[-*•\s]+$/g, '').trim();
    clean = clean.replace(/^(?:containing|such as|category|categories|severity|estimated)\s+/i, '').trim();
    if (clean.length > 1 && clean.length <= 30 && !/^(three|two|and|or|with|categories)$/i.test(clean)) {
      items.push(clean);
    }
  }

  return items.slice(0, 3);
}

function parseTitleAndSubItems(rawText: string): {
  title: string;
  subItems: string[];
  isDecision: boolean;
} {
  let text = rawText
    .replace(/^(?:Step|Stage|Phase)\s*\d+[:\s\-]*/i, '')
    .replace(/^\d+[\.\)]\s*/, '')
    .replace(/[.\s;:\-]+$/g, '')
    .trim();

  // Strip prompt layout instructions if present
  text = text.replace(/(?:Use a clean 16:9|white background|rounded rectangular|thin dark-gray connector|consistent technical infographic)[\s\S]*/gi, '').trim();

  let isDecision = /\?|decision|evaluat|required|check|if |whether/i.test(text);
  let subItems: string[] = [];

  // Check for parenthetical: e.g. "AI Decision Engine (Cleaning Required?)" or "AI Computer Vision Model (YOLO/CNN)"
  const parenMatch = text.match(/^([^(]+)\(([^)]+)\)$/);
  if (parenMatch) {
    const mainTitle = parenMatch[1].trim();
    const inside = parenMatch[2].trim();
    if (inside.includes('?') || /required|check/i.test(inside)) {
      isDecision = true;
      if (inside.length <= 25) {
        return {
          title: cleanNodeTitle(inside),
          subItems: [mainTitle.slice(0, 30)],
          isDecision: true
        };
      }
    }
    subItems = extractSubItems(inside);
    text = mainTitle;
  }

  // Check for keywords like "containing", "with", "showing", "categories:"
  const splitMatch = text.match(/^([^:]+?)\s+(?:containing|with|showing|consisting of|including|includes|categories:)\s+([\s\S]+)$/i);
  if (splitMatch) {
    text = splitMatch[1].trim();
    const rest = splitMatch[2].trim().replace(/^three categories:\s*/i, '');
    subItems = extractSubItems(rest);
  }

  const title = cleanNodeTitle(text);
  return { title, subItems, isDecision };
}

/**
 * Intelligent natural language parser for sequential workflows, pipelines, and branching processes.
 */
function parseSequentialProcess(prompt: string): ParsedProcess {
  const isHorizontal = !/vertical|top to bottom/i.test(prompt);
  let mainPrompt = prompt;
  const steps: ParsedStep[] = [];
  const branches: ParsedBranch[] = [];
  let sinkNode: ParsedStep | undefined;

  // 1. Extract Sink / Dashboard / Telemetry Console clause at the end
  const sinkMatch = mainPrompt.match(/(?:Display|Show|Send|Stream|Log|Output)\s+(?:real-time\s+)?(?:status\s+)?(?:on|to|into)\s+(?:an?\s+)?([^,;.]+?)(?:\s+(?:showing|containing|with)\s+([^.]+?))?\.?$/i);
  if (sinkMatch) {
    const sinkName = cleanNodeTitle(sinkMatch[1]);
    const rawSinkDetails = sinkMatch[2] ? extractSubItems(sinkMatch[2]) : [];
    if (sinkName && sinkName.length > 2 && !/^(white background|16:9|layout)/i.test(sinkName)) {
      sinkNode = {
        name: sinkName,
        subItems: rawSinkDetails,
        badge: 'Telemetry / Dashboard'
      };
      mainPrompt = mainPrompt.slice(0, sinkMatch.index).trim();
    }
  }

  // 2. Extract Branching clauses: "branch YES to Cleaning Mechanism Trigger (Water Spray & Wiper Actuator) and NO to No Action Needed"
  const yesNoMatch = mainPrompt.match(/(?:branch|branching|if)\s+(?:YES|TRUE|PASS)\s+(?:to|into)\s+([^,;.]+?)\s+and\s+(?:NO|FALSE|FAIL)\s+(?:to|into)\s+([^,;.]+)/i);
  if (yesNoMatch) {
    const yesPart = yesNoMatch[1].trim();
    const noPart = yesNoMatch[2].trim();

    const yesParsed = parseTitleAndSubItems(yesPart);
    const noParsed = parseTitleAndSubItems(noPart);

    branches.push({
      name: yesParsed.title,
      subItems: yesParsed.subItems,
      condition: 'YES',
      type: 'danger'
    });

    branches.push({
      name: noParsed.title,
      subItems: noParsed.subItems,
      condition: 'NO',
      type: 'neutral'
    });

    mainPrompt = mainPrompt.slice(0, yesNoMatch.index).trim();
  } else {
    const branchMatch = mainPrompt.match(/branching into ["']?([^"']+)["']?\s*(?:if|\(|when)\s*([^,;()]+?)(?:\)|,|\sor)\s*(?:into\s*)?["']?([^"']+)["']?\s*(?:if|\(|when)\s*([^,;.()]+)/i);
    if (branchMatch) {
      const b1Name = branchMatch[1].trim();
      const b1Cond = branchMatch[2].trim();
      const b2Name = branchMatch[3].trim();
      const b2Cond = branchMatch[4].trim();

      const isB1Success = /pass|safe|ok|success|valid|true|yes|clean/i.test(b1Cond + ' ' + b1Name);
      const isB2Danger = /fail|unsafe|reject|error|invalid|false|no|drain/i.test(b2Cond + ' ' + b2Name);

      branches.push({
        name: cleanNodeTitle(b1Name),
        condition: isB1Success ? 'Pass / OK' : b1Cond.slice(0, 20),
        type: isB1Success ? 'success' : 'neutral'
      });

      branches.push({
        name: cleanNodeTitle(b2Name),
        condition: isB2Danger ? 'Fail / Unsafe' : b2Cond.slice(0, 20),
        type: isB2Danger ? 'danger' : 'neutral'
      });

    mainPrompt = mainPrompt.slice(0, branchMatch.index).trim();
    }
  }

  // Clean any trailing "From the decision engine," or branching leftovers
  mainPrompt = mainPrompt.replace(/(?:From the decision engine|branch(?:ing)?|and finally)[,\s]*$/i, '').trim();

  // 3. Check for explicit START node
  const startMatch = mainPrompt.match(/\b(?:start|starting)\s+(?:from|with)\s+(?:an?\s+)?(?:[a-z0-9\-_]+\s+)*?(START|BEGIN|INPUT)\b/i);
  if (startMatch) {
    steps.push({
      name: startMatch[1].toUpperCase(),
      isStart: true,
      shapeType: 'pill'
    });
  }

  // 4. Extract Numbered Stages: e.g. "1. Image Acquisition...; 2. Image Pre-processing...; 7. AI Decision Engine..."
  const numberedRegex = /(?:(?:^|[:;\n\r]|(?:\band\s+))\s*(?:(?:Step|Stage|Phase)\s*\d+[:\s\-]*|\b\d+[\.\)]))\s*([^;]+?)(?=(?:[;\n\r]|\band\s+\d+[\.\)]|$))/gi;
  let numMatch: RegExpExecArray | null;
  const numMatches: string[] = [];

  while ((numMatch = numberedRegex.exec(mainPrompt)) !== null) {
    const rawChunk = numMatch[1].trim();
    if (rawChunk.length > 2) {
      numMatches.push(rawChunk);
    }
  }

  if (numMatches.length >= 2) {
    for (const chunk of numMatches) {
      const parsed = parseTitleAndSubItems(chunk);
      if (parsed.title) {
        steps.push({
          name: parsed.title,
          subItems: parsed.subItems,
          isDecision: parsed.isDecision
        });
      }
    }
  }

  // 5. If no numbered stages, extract quoted steps: e.g. "Stage 1" (details) -> "Stage 2" (details)
  if (steps.length < 2) {
    const quotedStepRegex = /["']([^"']{3,45})["'](?:\s*\(([^)]+)\))?/g;
    let qMatch: RegExpExecArray | null;
    while ((qMatch = quotedStepRegex.exec(mainPrompt)) !== null) {
      const rawName = qMatch[1].trim();
      const rawDesc = qMatch[2]?.trim();
      if (/^(diagram|process|system|pipeline|flowchart)$/i.test(rawName)) continue;
      steps.push({
        name: cleanNodeTitle(rawName),
        subItems: rawDesc ? extractSubItems(rawDesc) : []
      });
    }
  }

  // 6. If still < 2 steps, split by arrows (-> or -->)
  if (steps.length < 2 && (mainPrompt.includes('->') || mainPrompt.includes('-->'))) {
    const arrowParts = mainPrompt.split(/(?:->|-->|==>)/);
    for (const part of arrowParts) {
      const parsed = parseTitleAndSubItems(part);
      if (parsed.title && !/^(start|pipeline|flow|architecture|diagram)$/i.test(parsed.title)) {
        steps.push({
          name: parsed.title,
          subItems: parsed.subItems,
          isDecision: parsed.isDecision
        });
      }
    }
  }

  // 7. Fallback: Sequential transition phrases ("followed by", "then", "leading into")
  // Only extract concise titles, NEVER paragraph text!
  if (steps.length < 2) {
    const phrases = mainPrompt.split(/(?:\b(?:then|followed by|leading into|proceeding into|flowing through|passing into|connecting with an arrow to)\b)/i);
    for (const phrase of phrases) {
      const clean = phrase
        .replace(/^(create|draw|design|build|start with|showing|step-by-step|a horizontal main pipeline:?)\s+/i, '')
        .replace(/^[,\s;:\-]+|[,\s;:\-]+$/g, '')
        .trim();

      if (clean.length > 2) {
        const parsed = parseTitleAndSubItems(clean);
        if (parsed.title && parsed.title.length <= 40) {
          steps.push({
            name: parsed.title,
            subItems: parsed.subItems,
            isDecision: parsed.isDecision
          });
        }
      }
    }
  }

  return { steps, branches, sinkNode, isHorizontal };
}

function generateSequentialProcessDiagram(title: string, process: ParsedProcess): { xml: string; description: string } {
  const { steps, branches, sinkNode } = process;
  const nodeWidth = 185;
  const nodeHeight = 85;
  const pitchX = 230;

  let totalCols = steps.length;
  if (branches.length > 0) totalCols += 1;
  if (sinkNode) totalCols += 1;

  const totalWidth = Math.max(1400, totalCols * pitchX + 160);
  const totalHeight = branches.length > 0 ? 520 : 380;
  const centerY = branches.length > 0 ? 210 : 160;

  let nodesXml = '';
  let edgesXml = '';
  const nodeIds: string[] = [];

  steps.forEach((step, idx) => {
    const id = `node_step_${idx + 1}`;
    nodeIds.push(id);

    const x = 50 + idx * pitchX;
    const y = step.isDecision ? centerY - 10 : centerY;
    const w = step.isDecision ? 140 : step.isStart ? 110 : nodeWidth;
    const h = step.isDecision ? 95 : step.isStart ? 60 : nodeHeight;

    let style = '';
    if (step.isStart) {
      style = 'rounded=1;arcSize=50;whiteSpace=wrap;html=1;fillColor=#1e3a8a;strokeColor=#1d4ed8;strokeWidth=2;fontColor=#ffffff;fontSize=13;fontStyle=1;';
    } else if (step.isDecision) {
      style = 'rhombus;whiteSpace=wrap;html=1;fillColor=#fff7ed;strokeColor=#ea580c;strokeWidth=2;fontColor=#7c2d12;fontSize=11;fontStyle=1;';
    } else {
      style = getProcessNodeStyle(step.name, idx);
    }

    let label = `&lt;b&gt;${escapeXml(step.name)}&lt;/b&gt;`;
    if (!step.isDecision && !step.isStart && step.subItems && step.subItems.length > 0) {
      const bullets = step.subItems.map((s) => `• ${escapeXml(s)}`).join('&lt;br/&gt;');
      label += `&lt;br/&gt;&lt;font style=&quot;font-size: 10px; color: #475569; font-weight: normal;&quot;&gt;${bullets}&lt;/font&gt;`;
    }

    nodesXml += `
        <mxCell id="${id}" value="${label}" style="${style}" vertex="1" parent="1">
          <mxGeometry x="${x}" y="${y}" width="${w}" height="${h}" as="geometry" />
        </mxCell>`;

    if (idx > 0) {
      const prevId = nodeIds[idx - 1];
      edgesXml += `
        <mxCell id="e_step_${idx}" value="" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=#475569;strokeWidth=2;exitX=1;exitY=0.5;exitPerimeter=0;entryX=0;entryY=0.5;entryPerimeter=0;" edge="1" parent="1" source="${prevId}" target="${id}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
    }
  });

  // Render branching outcomes
  const lastBranchIds: string[] = [];
  if (branches.length > 0 && nodeIds.length > 0) {
    const lastNodeId = nodeIds[nodeIds.length - 1];
    const branchX = 50 + steps.length * pitchX;

    branches.forEach((b, bIdx) => {
      const branchId = `node_branch_${bIdx + 1}`;
      lastBranchIds.push(branchId);
      const branchY = bIdx === 0 ? centerY - 90 : centerY + 90;

      let bStyle = '';
      let edgeStroke = '#475569';
      let fontColor = '#0f172a';

      if (b.condition === 'YES' || b.type === 'danger') {
        bStyle = 'rounded=1;whiteSpace=wrap;html=1;fillColor=#eff6ff;strokeColor=#2563eb;strokeWidth=2;fontColor=#1e40af;fontSize=12;fontStyle=1;';
        edgeStroke = '#2563eb';
        fontColor = '#1e40af';
      } else {
        bStyle = 'rounded=1;whiteSpace=wrap;html=1;fillColor=#f8fafc;strokeColor=#64748b;strokeWidth=2;fontColor=#334155;fontSize=12;fontStyle=1;';
        edgeStroke = '#64748b';
        fontColor = '#334155';
      }

      let bLabel = `&lt;b&gt;${escapeXml(b.name)}&lt;/b&gt;`;
      if (b.subItems && b.subItems.length > 0) {
        const bullets = b.subItems.map((s) => `• ${escapeXml(s)}`).join('&lt;br/&gt;');
        bLabel += `&lt;br/&gt;&lt;font style=&quot;font-size: 10px; color: #475569; font-weight: normal;&quot;&gt;${bullets}&lt;/font&gt;`;
      }

      nodesXml += `
        <mxCell id="${branchId}" value="${bLabel}" style="${bStyle}" vertex="1" parent="1">
          <mxGeometry x="${branchX}" y="${branchY}" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;

      const exitY = bIdx === 0 ? '0.2' : '0.8';

      edgesXml += `
        <mxCell id="e_branch_${bIdx + 1}" value="${escapeXml(b.condition)}" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=${edgeStroke};strokeWidth=2;fontSize=11;fontStyle=1;fontColor=${fontColor};labelBackgroundColor=#ffffff;labelBorderColor=none;exitX=1;exitY=${exitY};exitPerimeter=0;entryX=0;entryY=0.5;entryPerimeter=0;" edge="1" parent="1" source="${lastNodeId}" target="${branchId}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
    });
  }

  // Render sink / Dashboard node
  if (sinkNode) {
    const sinkX = 50 + (steps.length + (branches.length > 0 ? 1 : 0)) * pitchX;
    const sinkY = centerY;
    const sinkId = 'node_sink_dashboard';

    let sinkLabel = `&lt;b&gt;${escapeXml(sinkNode.name)}&lt;/b&gt;`;
    if (sinkNode.subItems && sinkNode.subItems.length > 0) {
      const bullets = sinkNode.subItems.map((s) => `• ${escapeXml(s)}`).join('&lt;br/&gt;');
      sinkLabel += `&lt;br/&gt;&lt;font style=&quot;font-size: 10px; color: #0369a1; font-weight: normal;&quot;&gt;${bullets}&lt;/font&gt;`;
    }

    nodesXml += `
        <mxCell id="${sinkId}" value="${sinkLabel}" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#f0f9ff;strokeColor=#0284c7;strokeWidth=2;fontColor=#0369a1;fontSize=12;fontStyle=1;" vertex="1" parent="1">
          <mxGeometry x="${sinkX}" y="${sinkY}" width="${nodeWidth + 20}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;

    if (lastBranchIds.length > 0) {
      lastBranchIds.forEach((bId, idx) => {
        edgesXml += `
        <mxCell id="e_sink_${idx + 1}" value="Telemetry" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=#0284c7;strokeWidth=1.5;fontSize=10;fontColor=#0369a1;dashed=1;labelBackgroundColor=#ffffff;exitX=1;exitY=0.5;entryX=0;entryY=${idx === 0 ? '0.3' : '0.7'};" edge="1" parent="1" source="${bId}" target="${sinkId}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
      });
    } else if (nodeIds.length > 0) {
      const lastId = nodeIds[nodeIds.length - 1];
      edgesXml += `
        <mxCell id="e_sink" value="Status" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=#0284c7;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;exitX=1;exitY=0.5;entryX=0;entryY=0.5;" edge="1" parent="1" source="${lastId}" target="${sinkId}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
    }
  }

  const xml = wrapInMxfile(title, totalWidth, totalHeight, nodesXml, edgesXml);
  return {
    xml,
    description: `Generated **${title}** with ${steps.length} sequential stages${branches.length > 0 ? `, ${branches.length} decision branches` : ''}${sinkNode ? `, and ${sinkNode.name}` : ''}.`
  };
}

function getProcessNodeStyle(name: string, _index = 0): string {
  const lower = name.toLowerCase();

  // Sensors / Data Acquisition / Camera / Hardware
  if (/sensor|camera|esp32|hardware|acquisition|data intake|input|ingress/i.test(lower)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#eff6ff;strokeColor=#3b82f6;strokeWidth=2;fontColor=#1e3a8a;fontSize=12;fontStyle=1;';
  }

  // Pre-processing / Image processing / Transform / Filter
  if (/pre-process|resize|filter|transform|normaliz|noise/i.test(lower)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#f0fdfa;strokeColor=#0d9488;strokeWidth=2;fontColor=#134e4a;fontSize=12;fontStyle=1;';
  }

  // AI / ML / Vision Model / Neural / YOLO / CNN
  if (/ai|vision|model|yolo|cnn|neural|detect|infer/i.test(lower)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#faf5ff;strokeColor=#8b5cf6;strokeWidth=2;fontColor=#581c87;fontSize=12;fontStyle=1;';
  }

  // Classification / Categorization / Severity
  if (/classif|severity|estimat|loss|evaluat/i.test(lower)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#fffbeb;strokeColor=#f59e0b;strokeWidth=2;fontColor=#78350f;fontSize=12;fontStyle=1;';
  }

  // Standard Stage
  return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#f0f9ff;strokeColor=#0284c7;strokeWidth=2;fontColor=#0369a1;fontSize=12;fontStyle=1;';
}

function generateLayeredArchitectureDiagram(
  mainTitle: string,
  layerMatches: RegExpMatchArray[]
): { xml: string; description: string } {
  const layers: { layerNumber: string; title: string; nodes: string[] }[] = [];

  layerMatches.forEach((m) => {
    const num = m[1].trim();
    const layerName = m[2].trim();
    const innerContent = (m[3] || m[4] || '').trim();

    const nodes: string[] = [];
    if (innerContent.includes('->')) {
      innerContent.split('->').forEach((p) => {
        const t = p.trim();
        if (t) nodes.push(t);
      });
    } else if (innerContent) {
      nodes.push(innerContent);
    } else {
      nodes.push(layerName);
    }

    layers.push({
      layerNumber: num,
      title: `Tier ${num}: ${layerName}`,
      nodes: nodes.length > 0 ? nodes : [layerName]
    });
  });

  const nodeWidth = 180;
  const nodeHeight = 65;
  const nodePitchX = 230;
  const layerWidth = Math.max(900, Math.max(...layers.map((l) => l.nodes.length), 3) * nodePitchX + 80);
  const layerPitchY = 180;
  const totalHeight = 80 + layers.length * layerPitchY + 60;
  const totalWidth = layerWidth + 80;

  let nodesXml = '';
  let edgesXml = '';
  let cellIdCounter = 10;
  const layerNodeIds: Record<number, string[]> = {};

  layers.forEach((layer, layerIdx) => {
    const layerY = 80 + layerIdx * layerPitchY;
    layerNodeIds[layerIdx] = [];

    const count = layer.nodes.length;
    const startX = Math.max(60, 40 + Math.round((layerWidth - count * nodePitchX) / 2));

    layer.nodes.forEach((nodeName, nodeIdx) => {
      const nodeId = `node_${cellIdCounter++}`;
      layerNodeIds[layerIdx].push(nodeId);

      const nodeX = startX + nodeIdx * nodePitchX;
      const nodeY = layerY + 20;
      const style = getNodeStyle(nodeName, layerIdx);

      nodesXml += `
        <mxCell id="${nodeId}" value="&lt;b&gt;${escapeXml(nodeName)}&lt;/b&gt;" style="${style}" vertex="1" parent="1">
          <mxGeometry x="${nodeX}" y="${nodeY}" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;
    });
  });

  // Inter-layer connections
  for (let l = 0; l < layers.length - 1; l++) {
    const currentLayerNodes = layerNodeIds[l];
    const nextLayerNodes = layerNodeIds[l + 1];

    if (currentLayerNodes.length > 0 && nextLayerNodes.length > 0) {
      const sourceId = currentLayerNodes[0];
      const targetId = nextLayerNodes[0];

      edgesXml += `
        <mxCell id="e_layer_${l + 1}_${l + 2}" value="" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=#475569;strokeWidth=2;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="${sourceId}" target="${targetId}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
    }
  }

  const xml = wrapInMxfile(mainTitle, totalWidth, totalHeight, nodesXml, edgesXml);
  return {
    xml,
    description: `Generated **${mainTitle}** with ${layers.length} architectural tiers.`
  };
}

export interface DomainComponentDef {
  name: string;
  badge: string;
  role: string;
  tier: 1 | 2 | 3 | 4 | 5 | 6; // 1: Ingress/Client, 2: Gateway/Edge, 3: Services/Inference, 4: Events, 5: Storage, 6: Operations
  shapeType?: 'rounded' | 'cylinder' | 'rhombus';
}

export interface DomainArchitectureBlueprint {
  title: string;
  visualComposition: string;
  zones: {
    dmzTitle: string;
    meshTitle: string;
    storageTitle: string;
  };
  components: DomainComponentDef[];
  protocols: Array<{
    sourceName: string;
    targetName: string;
    protocol: string;
  }>;
}

function generateComponentArchitectureDiagram(mainTitle: string, cleanPrompt: string): { xml: string; description: string } {
  const blueprint = resolveDomainArchitecture(cleanPrompt, mainTitle);

  // Separate components into tiers
  const t1_clients = blueprint.components.filter((c) => c.tier === 1);
  const t2_gateways = blueprint.components.filter((c) => c.tier === 2);
  const t3_services = blueprint.components.filter((c) => c.tier === 3);
  const t4_events = blueprint.components.filter((c) => c.tier === 4);
  const t5_storage = blueprint.components.filter((c) => c.tier === 5);
  const t6_monitoring = blueprint.components.filter((c) => c.tier === 6);

  const nodeWidth = 230;
  const nodeHeight = 85;
  const nodePitchX = 270;
  const maxInRow = Math.max(
    t1_clients.length,
    t2_gateways.length,
    t3_services.length,
    t4_events.length,
    t5_storage.length,
    t6_monitoring.length,
    3
  );
  const totalWidth = Math.max(1600, maxInRow * nodePitchX + 160);
  const totalHeight = t6_monitoring.length > 0 ? 1360 : 1120;

  let nodesXml = '';
  let edgesXml = '';
  let idCounter = 10;
  const nameToId = new Map<string, string>();

  // Boundary Container 1: DMZ & Public Ingress / Field Edge
  nodesXml += `
        <mxCell id="zone_dmz" value="&lt;b&gt;${escapeXml(blueprint.zones.dmzTitle)}&lt;/b&gt;" style="swimlane;whiteSpace=wrap;html=1;fillColor=#f8fafc;strokeColor=#94a3b8;strokeWidth=1.5;dashed=1;fontStyle=1;fontSize=12;fontColor=#0f172a;startSize=26;rounded=1;arcSize=4;" vertex="1" parent="1">
          <mxGeometry x="60" y="80" width="${totalWidth - 120}" height="270" as="geometry" />
        </mxCell>`;

  // Tier 1 Nodes (Inside Ingress)
  const t1StartX = Math.max(100, Math.round((totalWidth - t1_clients.length * nodePitchX) / 2));
  t1_clients.forEach((c, idx) => {
    const id = `node_t1_${idx + 1}`;
    nameToId.set(c.name, id);
    const x = t1StartX + idx * nodePitchX;
    nodesXml += `
        <mxCell id="${id}" value="&lt;b&gt;${escapeXml(c.name)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size:10px; color:#475569;&quot;&gt;• ${escapeXml(c.badge)}&lt;br/&gt;• ${escapeXml(c.role)}&lt;/font&gt;" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#eff6ff;strokeColor=#3b82f6;strokeWidth=2;fontColor=#1e3a8a;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="${x}" y="125" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;
  });

  // Tier 2 Nodes (Gateways / Edge Processors)
  const t2StartX = Math.max(100, Math.round((totalWidth - t2_gateways.length * nodePitchX) / 2));
  t2_gateways.forEach((g, idx) => {
    const id = `node_t2_${idx + 1}`;
    nameToId.set(g.name, id);
    const x = t2StartX + idx * nodePitchX;
    nodesXml += `
        <mxCell id="${id}" value="&lt;b&gt;${escapeXml(g.name)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size:10px; color:#475569;&quot;&gt;• ${escapeXml(g.badge)}&lt;br/&gt;• ${escapeXml(g.role)}&lt;/font&gt;" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#eef2ff;strokeColor=#6366f1;strokeWidth=2;fontColor=#312e81;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="${x}" y="240" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;
  });

  // Boundary Container 2: Private Application / Compute Mesh
  nodesXml += `
        <mxCell id="zone_mesh" value="&lt;b&gt;${escapeXml(blueprint.zones.meshTitle)}&lt;/b&gt;" style="swimlane;whiteSpace=wrap;html=1;fillColor=#faf5ff;strokeColor=#c084fc;strokeWidth=1.5;dashed=1;fontStyle=1;fontSize=12;fontColor=#581c87;startSize=26;rounded=1;arcSize=4;" vertex="1" parent="1">
          <mxGeometry x="60" y="390" width="${totalWidth - 120}" height="280" as="geometry" />
        </mxCell>`;

  // Tier 3 Nodes (Microservices / Core Workers)
  const t3StartX = Math.max(100, Math.round((totalWidth - t3_services.length * nodePitchX) / 2));
  t3_services.forEach((s, idx) => {
    const id = `node_t3_${idx + 1}`;
    nameToId.set(s.name, id);
    const x = t3StartX + idx * nodePitchX;
    const isAiModel = /yolo|classifier|vision|cnn|neural|ai|model|inference/i.test(s.name);
    const style = isAiModel
      ? 'rounded=1;whiteSpace=wrap;html=1;fillColor=#faf5ff;strokeColor=#8b5cf6;strokeWidth=2;fontColor=#581c87;fontSize=12;'
      : 'rounded=1;whiteSpace=wrap;html=1;fillColor=#ffffff;strokeColor=#6366f1;strokeWidth=2;fontColor=#312e81;fontSize=12;';

    nodesXml += `
        <mxCell id="${id}" value="&lt;b&gt;${escapeXml(s.name)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size:10px; color:#475569;&quot;&gt;• ${escapeXml(s.badge)}&lt;br/&gt;• ${escapeXml(s.role)}&lt;/font&gt;" style="${style}" vertex="1" parent="1">
          <mxGeometry x="${x}" y="450" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;
  });

  // Tier 4 Nodes (Event Mesh / Broker)
  if (t4_events.length > 0) {
    const t4StartX = Math.max(100, Math.round((totalWidth - t4_events.length * 420) / 2));
    t4_events.forEach((ev, idx) => {
      const id = `node_t4_${idx + 1}`;
      nameToId.set(ev.name, id);
      const x = t4StartX + idx * 440;
      nodesXml += `
        <mxCell id="${id}" value="&lt;b&gt;${escapeXml(ev.name)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size:10px; color:#78350f;&quot;&gt;• ${escapeXml(ev.badge)}&lt;br/&gt;• ${escapeXml(ev.role)}&lt;/font&gt;" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#fffbeb;strokeColor=#f59e0b;strokeWidth=2;fontColor=#78350f;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="${x}" y="570" width="${Math.max(nodeWidth + 60, 360)}" height="75" as="geometry" />
        </mxCell>`;
    });
  }

  // Boundary Container 3: Persistence & Storage Tier
  nodesXml += `
        <mxCell id="zone_storage" value="&lt;b&gt;${escapeXml(blueprint.zones.storageTitle)}&lt;/b&gt;" style="swimlane;whiteSpace=wrap;html=1;fillColor=#f0fdf4;strokeColor=#86efac;strokeWidth=1.5;dashed=1;fontStyle=1;fontSize=12;fontColor=#064e3b;startSize=26;rounded=1;arcSize=4;" vertex="1" parent="1">
          <mxGeometry x="60" y="710" width="${totalWidth - 120}" height="260" as="geometry" />
        </mxCell>`;

  // Tier 5 Nodes (Databases, Caches & Lakes)
  const t5StartX = Math.max(100, Math.round((totalWidth - t5_storage.length * nodePitchX) / 2));
  t5_storage.forEach((db, idx) => {
    const id = `node_t5_${idx + 1}`;
    nameToId.set(db.name, id);
    const x = t5StartX + idx * nodePitchX;
    const isRedis = /redis|cache|memcache/i.test(db.name);
    const isS3 = /s3|lake|object|archive|minio/i.test(db.name);
    const style = isRedis
      ? 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=14;fillColor=#f0fdfa;strokeColor=#0d9488;strokeWidth=2;fontColor=#134e4a;fontSize=12;'
      : isS3
      ? 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=14;fillColor=#f8fafc;strokeColor=#64748b;strokeWidth=2;fontColor=#0f172a;fontSize=12;'
      : 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=14;fillColor=#ecfdf5;strokeColor=#10b981;strokeWidth=2;fontColor=#064e3b;fontSize=12;';

    nodesXml += `
        <mxCell id="${id}" value="&lt;b&gt;${escapeXml(db.name)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size:10px; color:#064e3b;&quot;&gt;• ${escapeXml(db.badge)}&lt;br/&gt;• ${escapeXml(db.role)}&lt;/font&gt;" style="${style}" vertex="1" parent="1">
          <mxGeometry x="${x}" y="770" width="${nodeWidth}" height="90" as="geometry" />
        </mxCell>`;
  });

  // Tier 6 Nodes (Operations & Monitoring)
  if (t6_monitoring.length > 0) {
    const t6StartX = Math.max(100, Math.round((totalWidth - t6_monitoring.length * (nodeWidth + 60)) / 2));
    t6_monitoring.forEach((m, idx) => {
      const id = `node_t6_${idx + 1}`;
      nameToId.set(m.name, id);
      const x = t6StartX + idx * (nodeWidth + 80);
      nodesXml += `
        <mxCell id="${id}" value="&lt;b&gt;${escapeXml(m.name)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size:10px; color:#0369a1;&quot;&gt;• ${escapeXml(m.badge)}&lt;br/&gt;• ${escapeXml(m.role)}&lt;/font&gt;" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#f0f9ff;strokeColor=#0284c7;strokeWidth=2;fontColor=#0369a1;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="${x}" y="1010" width="${nodeWidth + 40}" height="80" as="geometry" />
        </mxCell>`;
    });
  }

  // Compile Blueprint Directed Protocols
  blueprint.protocols.forEach((p) => {
    const srcId = nameToId.get(p.sourceName);
    const tgtId = nameToId.get(p.targetName);
    if (srcId && tgtId) {
      edgesXml += `
        <mxCell id="e_${idCounter++}" value="${escapeXml(p.protocol)}" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;strokeColor=#475569;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="${srcId}" target="${tgtId}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
    }
  });

  // Fallback wires if blueprint protocols were incomplete
  if (edgesXml.length < 20) {
    t1_clients.forEach((c) => {
      const src = nameToId.get(c.name);
      t2_gateways.forEach((g) => {
        const tgt = nameToId.get(g.name);
        if (src && tgt) {
          edgesXml += `
        <mxCell id="e_${idCounter++}" value="HTTPS / Stream" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;strokeColor=#3b82f6;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="${src}" target="${tgt}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
        }
      });
    });

    t2_gateways.forEach((g) => {
      const src = nameToId.get(g.name);
      t3_services.forEach((s) => {
        const tgt = nameToId.get(s.name);
        if (src && tgt) {
          edgesXml += `
        <mxCell id="e_${idCounter++}" value="gRPC / Protobuf" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;strokeColor=#6366f1;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="${src}" target="${tgt}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
        }
      });
    });

    t3_services.forEach((s, idx) => {
      const src = nameToId.get(s.name);
      if (t4_events.length > 0) {
        const tgt = nameToId.get(t4_events[idx % t4_events.length].name);
        if (src && tgt) {
          edgesXml += `
        <mxCell id="e_${idCounter++}" value="Publish Event" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;strokeColor=#f59e0b;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="${src}" target="${tgt}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
        }
      }
      if (t5_storage.length > 0) {
        const tgt = nameToId.get(t5_storage[idx % t5_storage.length].name);
        if (src && tgt) {
          edgesXml += `
        <mxCell id="e_${idCounter++}" value="SQL Read/Write" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;strokeColor=#10b981;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="${src}" target="${tgt}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
        }
      }
    });
  }

  const xml = wrapInMxfile(blueprint.title, totalWidth, totalHeight, nodesXml, edgesXml);

  // Format rich 3-Phase Thinking & Roadmap description
  const description = `### 💭 Phase 1: Visual Conceptualization & Layout Strategy
- **Visual Composition**: ${blueprint.visualComposition}
- **Boundary Containers**: Segregated into **${blueprint.zones.dmzTitle}**, **${blueprint.zones.meshTitle}**, and **${blueprint.zones.storageTitle}**
- **Color Palette**: Semantic color coding with Sky Blue (Ingress/Field), Indigo/Purple (Services/AI), Amber (Event Mesh), Emerald (Databases), and Sky (Observability)

### 🏗️ Phase 2: Domain Structure & Component Decomposition
${blueprint.components.map((c) => `- **${c.name}** (\`${c.badge}\`): ${c.role}`).join('\n')}

### 🗺️ Phase 3: Draw.io Canvas Roadmap & Wiring Matrix
- **Node Matrix**: Total **${blueprint.components.length} production components** compiled with explicit geometries and boundary groupings.
- **Protocol Flow**:
${blueprint.protocols.map((p, i) => `  ${i + 1}. **${p.sourceName}** ➔ \`${p.protocol}\` ➔ **${p.targetName}**`).join('\n')}`;

  return { xml, description };
}

function getNodeStyle(name: string, layerIndex = 0): string {
  const lower = name.toLowerCase();

  // Database / Storage
  if (/database|db|sql|store|storage|s3|redis|postgres|mongo|dynamo|bucket/i.test(lower)) {
    return 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=15;fillColor=#ecfdf5;strokeColor=#10b981;strokeWidth=2;fontColor=#064e3b;fontSize=12;fontStyle=1;';
  }

  // Sensors / IoT / Stream / Queue
  if (/sensor|sensing|tds|turbidity|ph|orp|temp|kafka|queue|stream|sqs|event/i.test(lower)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#fffbeb;strokeColor=#f59e0b;strokeWidth=2;fontColor=#78350f;fontSize=12;fontStyle=1;';
  }

  // Decision / Evaluation / Router
  if (/decision|router|evaluat|check|switch|rule/i.test(lower)) {
    return 'rhombus;whiteSpace=wrap;html=1;fillColor=#fff7ed;strokeColor=#ea580c;strokeWidth=2;fontColor=#7c2d12;fontSize=12;fontStyle=1;';
  }

  // Security / Auth / Controller / Brain
  if (/auth|security|controller|embedded|brain|guard|key/i.test(lower)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#faf5ff;strokeColor=#8b5cf6;strokeWidth=2;fontColor=#581c87;fontSize=12;fontStyle=1;';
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

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * NLP Comma + Conjunction Graph Parser
 * ─────────────────────────────────────────────────────────────────────────────
 * Research basis: Breaking natural language into diagram elements uses the same
 * chunking strategy as dependency parsing in NLP:
 *   1. Comma-split → clause segmentation (coordination)
 *   2. Conjunction/preposition split → edge creation (hypotaxis / parataxis)
 *   3. Keyword matching → node type / shape annotation (lexical semantics)
 *   4. Graph topology analysis → auto-layout (pipeline vs. hub-spoke vs. tiers)
 *
 * The "comma + conjunction" model is grounded in Rhetorical Structure Theory
 * (RST) where connectives signal relational propositions between discourse units.
 *
 * Logic:
 *   Input:  "sensor data, then pre-processing and feature extraction, leading to ML model"
 *   Tokens: ["sensor data", "pre-processing", "feature extraction", "ML model"]
 *   Edges:  [0→1, 1→2 (branch), 2→3]
 *
 * The parser returns null when it finds fewer than 3 meaningful nodes (defers
 * to existing heuristics in that case).
 * ─────────────────────────────────────────────────────────────────────────────
 */

// Conjunction / flow connective patterns that produce EDGES (ordered: most specific first)
const EDGE_CONNECTIVES = [
  // Explicit flow arrows
  { re: /\s*(?:-->|->|→|⟶)\s*/g, label: '' },
  // Sequential connectives
  { re: /\s*,?\s*(?:and\s+)?then\s+/gi, label: '' },
  { re: /\s*,?\s*followed\s+by\s+/gi, label: '' },
  { re: /\s*,?\s*leading\s+to\s+/gi, label: '' },
  { re: /\s*,?\s*leads?\s+to\s+/gi, label: '' },
  { re: /\s*,?\s*proceeding\s+(?:to|into)\s+/gi, label: '' },
  { re: /\s*,?\s*flowing\s+(?:to|into|through)\s+/gi, label: '' },
  { re: /\s*,?\s*passing\s+(?:to|into|through)\s+/gi, label: '' },
  { re: /\s*,?\s*sends?\s+(?:data\s+)?to\s+/gi, label: 'sends data' },
  { re: /\s*,?\s*connect(?:s|ed|ing)?\s+to\s+/gi, label: 'connects' },
  { re: /\s*,?\s*linked?\s+to\s+/gi, label: '' },
  { re: /\s*,?\s*routes?\s+to\s+/gi, label: 'routes' },
  { re: /\s*,?\s*forward(?:s|ed|ing)?\s+to\s+/gi, label: 'forwards' },
  { re: /\s*,?\s*(?:which\s+)?triggers?\s+/gi, label: 'triggers' },
  { re: /\s*,?\s*(?:which\s+)?activates?\s+/gi, label: 'activates' },
  // "through / via / using"  → intermediate node connector
  { re: /\s*,?\s*(?:through|via|using|with)\s+/gi, label: 'via' },
  // "into"
  { re: /\s*,?\s*into\s+/gi, label: '' },
  // Generic "and" — only last resort (lowest priority)
  { re: /\s*,\s+and\s+/gi, label: '' },
];

// Filler words to strip from raw segments before using as node labels
const STRIP_PREFIXES = /^(?:the|a|an|its|their|this|that|which|each|every|some|any|all|both|either|another|new|existing|additional|following|above|below|next)\s+/gi;

// Node type classifier → Draw.io style
function classifyNlNode(label: string): string {
  const l = label.toLowerCase();
  if (/\bstart\b|\bbegin\b|\bentry\b|\binput\b/.test(l)) {
    return 'rounded=1;arcSize=50;whiteSpace=wrap;html=1;fillColor=#dcfce7;strokeColor=#16a34a;strokeWidth=2;fontColor=#14532d;fontSize=12;fontStyle=1;';
  }
  if (/\bend\b|\bstop\b|\bexit\b|\boutput\b|\bresult\b|\bresponse\b|\breturn\b/.test(l)) {
    return 'rounded=1;arcSize=50;whiteSpace=wrap;html=1;fillColor=#fee2e2;strokeColor=#dc2626;strokeWidth=2;fontColor=#7f1d1d;fontSize=12;fontStyle=1;';
  }
  if (/database|db|storage|store|redis|mongo|postgres|sql|s3|bucket|lake|cache|index/.test(l)) {
    return 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=14;fillColor=#ecfdf5;strokeColor=#10b981;strokeWidth=2;fontColor=#064e3b;fontSize=12;fontStyle=1;';
  }
  if (/decision|check|verify|validate|evaluat|condition|if |whether|test|inspect/.test(l)) {
    return 'rhombus;whiteSpace=wrap;html=1;fillColor=#fff7ed;strokeColor=#ea580c;strokeWidth=2;fontColor=#7c2d12;fontSize=12;fontStyle=1;';
  }
  if (/sensor|iot|device|hardware|camera|gps|beacon|scanner|rfid|actuator|meter/.test(l)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#fffbeb;strokeColor=#f59e0b;strokeWidth=2;fontColor=#78350f;fontSize=12;fontStyle=1;';
  }
  if (/ai|ml|model|neural|predict|classi|detect|train|infer|llm|gpt|bert/.test(l)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#f5f3ff;strokeColor=#7c3aed;strokeWidth=2;fontColor=#4c1d95;fontSize=12;fontStyle=1;';
  }
  if (/api|gateway|proxy|router|load.?balanc|cdn|nginx|ingress/.test(l)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#eff6ff;strokeColor=#3b82f6;strokeWidth=2;fontColor=#1e3a8a;fontSize=12;fontStyle=1;';
  }
  if (/alert|notif|email|sms|push|webhook|slack|telegram/.test(l)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#fdf2f8;strokeColor=#db2777;strokeWidth=2;fontColor=#831843;fontSize=12;fontStyle=1;';
  }
  if (/user|client|browser|mobile|app|frontend|dashboard|portal|ui/.test(l)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#f0f9ff;strokeColor=#0284c7;strokeWidth=2;fontColor=#0369a1;fontSize=12;fontStyle=1;';
  }
  // Default
  return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#f8fafc;strokeColor=#475569;strokeWidth=2;fontColor=#0f172a;fontSize=12;fontStyle=1;';
}

interface NlNode {
  id: string;
  label: string;
  style: string;
}
interface NlEdge {
  srcId: string;
  tgtId: string;
  label: string;
}

function parseNaturalLanguageToGraph(prompt: string, title: string): { xml: string; description: string } | null {
  // ── PHASE 1: Tokenize on commas (primary clause boundary) ──────────────────
  // First normalise arrow-like notation to commas so the comma split catches them
  let normalised = prompt
    .replace(/\s*(?:-->|->|→|⟶)\s*/g, ', ')
    // remove "create/draw/design/build/make a/an <X> diagram/system" prefix instructions
    .replace(/^(?:create|draw|design|build|generate|make)\s+(?:an?\s+)?(?:[a-z0-9 \-]+?\s+)?(?:diagram|system|architecture|flowchart|chart)\s+(?:for|of|showing|with|that|which)?\s*/i, '')
    .replace(/^(?:create|draw|design|build|generate|make)\s+(?:an?\s+)?\s*/i, '')
    .trim();

  // Split on commas (the primary natural-language separator)
  const rawSegments = normalised.split(/\s*,\s*/);

  // ── PHASE 2: Within each segment, detect conjunction / connective phrases ──
  // Each segment may itself contain "and then", "leading to", "through", etc.
  // We split on those to get sub-segments and record the edge labels.
  interface RawSegment { text: string; edgeLabel: string }
  const allSegments: RawSegment[] = [];

  for (const seg of rawSegments) {
    let remainder = seg.trim();
    let lastLabel = '';
    let found = true;

    while (found && remainder.length > 0) {
      found = false;
      for (const { re, label } of EDGE_CONNECTIVES) {
        re.lastIndex = 0;
        const m = re.exec(remainder);
        if (m && m.index > 0) {
          const before = remainder.slice(0, m.index).trim();
          if (before.length >= 2) {
            allSegments.push({ text: before, edgeLabel: lastLabel });
            lastLabel = label;
            remainder = remainder.slice(m.index + m[0].length).trim();
            found = true;
            break;
          }
        }
      }
    }

    if (remainder.length >= 2) {
      allSegments.push({ text: remainder, edgeLabel: lastLabel });
    }
  }

  // ── PHASE 3: Normalise and deduplicate node labels ─────────────────────────
  function normaliseLabel(raw: string): string {
    return raw
      .replace(STRIP_PREFIXES, '')
      .replace(/[.!?]+$/, '')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase()); // Title Case
  }

  const seen = new Map<string, string>(); // normalised label → id
  const nodes: NlNode[] = [];
  const edges: NlEdge[] = [];
  const segNodeIds: string[] = [];

  for (let i = 0; i < allSegments.length; i++) {
    const label = normaliseLabel(allSegments[i].text);
    if (!label || label.length < 2 || label.length > 80) {
      segNodeIds.push('');
      continue;
    }

    // Deduplicate
    const existing = seen.get(label.toLowerCase());
    if (existing) {
      segNodeIds.push(existing);
      continue;
    }

    const id = `nl_node_${nodes.length + 1}`;
    const style = classifyNlNode(label);
    nodes.push({ id, label, style });
    seen.set(label.toLowerCase(), id);
    segNodeIds.push(id);
  }

  // Need at least 3 meaningful nodes to use this path (otherwise defer)
  const uniqueNodeCount = nodes.length;
  if (uniqueNodeCount < 3) return null;

  // ── PHASE 4: Build edge list from sequential adjacency ─────────────────────
  for (let i = 1; i < segNodeIds.length; i++) {
    const src = segNodeIds[i - 1];
    const tgt = segNodeIds[i];
    if (src && tgt && src !== tgt) {
      // Avoid duplicate edges
      const already = edges.some((e) => e.srcId === src && e.tgtId === tgt);
      if (!already) {
        edges.push({ srcId: src, tgtId: tgt, label: allSegments[i].edgeLabel || '' });
      }
    }
  }

  // ── PHASE 5: Auto-layout ──────────────────────────────────────────────────
  // Detect topology:
  //   • Pipeline  → each node connects to the next (chain)
  //   • Hub-spoke → one central node connects to many
  //   • Tiers     → nodes explicitly named with "tier/layer/level"
  const inDegree = new Map<string, number>();
  const outDegree = new Map<string, number>();
  nodes.forEach((n) => { inDegree.set(n.id, 0); outDegree.set(n.id, 0); });
  edges.forEach((e) => {
    outDegree.set(e.srcId, (outDegree.get(e.srcId) || 0) + 1);
    inDegree.set(e.tgtId, (inDegree.get(e.tgtId) || 0) + 1);
  });

  const maxOut = Math.max(...outDegree.values());
  const isHubSpoke = maxOut >= Math.floor(uniqueNodeCount * 0.5) && uniqueNodeCount >= 4;
  const isTiered = /tier|layer|level/i.test(prompt) && uniqueNodeCount >= 4;

  const nodeWidth = 180;
  const nodeHeight = 70;

  let nodesXml = '';
  let edgesXml = '';

  if (isHubSpoke) {
    // Star layout: hub in centre, spokes arranged around it
    const hubId = [...outDegree.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const hub = nodes.find((n) => n.id === hubId)!;
    const spokes = nodes.filter((n) => n.id !== hubId);
    const cx = 500, cy = 400;
    const radius = Math.max(280, spokes.length * 55);

    nodesXml += `\n        <mxCell id="${hub.id}" value="&lt;b&gt;${escapeXml(hub.label)}&lt;/b&gt;" style="${hub.style}" vertex="1" parent="1">
          <mxGeometry x="${cx - nodeWidth / 2}" y="${cy - nodeHeight / 2}" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;

    spokes.forEach((n, idx) => {
      const angle = (2 * Math.PI * idx) / spokes.length - Math.PI / 2;
      const x = Math.round(cx + radius * Math.cos(angle) - nodeWidth / 2);
      const y = Math.round(cy + radius * Math.sin(angle) - nodeHeight / 2);
      nodesXml += `\n        <mxCell id="${n.id}" value="&lt;b&gt;${escapeXml(n.label)}&lt;/b&gt;" style="${n.style}" vertex="1" parent="1">
          <mxGeometry x="${x}" y="${y}" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;
    });

  } else if (isTiered && uniqueNodeCount >= 4) {
    // Vertical tiers: distribute evenly by row
    const cols = Math.ceil(Math.sqrt(uniqueNodeCount));
    const pitchX = nodeWidth + 80;
    const pitchY = nodeHeight + 100;
    const totalW = cols * pitchX + 60;
    nodes.forEach((n, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = Math.round((totalW - cols * pitchX) / 2) + col * pitchX + 60;
      const y = 80 + row * pitchY;
      nodesXml += `\n        <mxCell id="${n.id}" value="&lt;b&gt;${escapeXml(n.label)}&lt;/b&gt;" style="${n.style}" vertex="1" parent="1">
          <mxGeometry x="${x}" y="${y}" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;
    });

  } else {
    // Default: horizontal pipeline (left → right)
    const pitchX = nodeWidth + 100;
    const centerY = 200;

    nodes.forEach((n, idx) => {
      const x = 60 + idx * pitchX;
      nodesXml += `\n        <mxCell id="${n.id}" value="&lt;b&gt;${escapeXml(n.label)}&lt;/b&gt;" style="${n.style}" vertex="1" parent="1">
          <mxGeometry x="${x}" y="${centerY}" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;
    });
  }

  // ── PHASE 6: Render edges ──────────────────────────────────────────────────
  edges.forEach((e, idx) => {
    const edgeLabel = e.label ? escapeXml(e.label) : '';
    edgesXml += `\n        <mxCell id="nl_edge_${idx + 1}" value="${edgeLabel}" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=#475569;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;" edge="1" parent="1" source="${e.srcId}" target="${e.tgtId}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
  });

  const totalW = isHubSpoke ? 1000 : Math.max(900, uniqueNodeCount * (nodeWidth + 100) + 60);
  const totalH = isHubSpoke ? 800 : (isTiered ? Math.ceil(uniqueNodeCount / Math.ceil(Math.sqrt(uniqueNodeCount))) * (nodeHeight + 100) + 120 : 450);

  const xml = wrapInMxfile(title, totalW, totalH, nodesXml, edgesXml);
  return {
    xml,
    description: `Generated **${title}** diagram with **${uniqueNodeCount} nodes** and **${edges.length} connections** parsed from natural language using comma + conjunction tokenization.`
  };
}

function wrapInMxfile(title: string, width: number, height: number, nodesXml: string, edgesXml: string): string {
  return `<mxfile host="app.diagrams.net">
  <diagram id="generated_diagram" name="Page-1">
    <mxGraphModel dx="1600" dy="1000" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="${width}" pageHeight="${height}" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <mxCell id="frame_title" value="&lt;b&gt;${escapeXml(title)}&lt;/b&gt;" style="text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;whiteSpace=wrap;rounded=0;fontSize=16;fontColor=#0f172a;fontStyle=1;" vertex="1" parent="1">
          <mxGeometry x="40" y="25" width="600" height="30" as="geometry" />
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

export function resolveDomainArchitecture(prompt: string, title: string): DomainArchitectureBlueprint {
  const p = (prompt + ' ' + title).toLowerCase();

  // 1. Solar Panel & Renewable Energy Monitoring (with Computer Vision / Drones / SCADA)
  if (/solar|photovoltaic|pv\b|panel|renewable|inverter/i.test(p)) {
    const hasVision = /vision|camera|thermal|defect|yolo|image|drone|cctv|optical/i.test(p);
    return {
      title: hasVision
        ? 'Solar Panel Monitoring & Computer Vision SCADA System'
        : 'Solar Energy Plant Monitoring & SCADA Architecture',
      visualComposition: 'Multi-Tier Field-to-Cloud Distributed Architecture (2400x1360)',
      zones: {
        dmzTitle: 'Solar Field Ingress & Optical/Thermal Sensor Zone',
        meshTitle: 'Edge Computing, YOLOv8 Vision Inference & Analytics Mesh',
        storageTitle: 'Time-Series Yield DB & Defect Evidence Lake (Multi-AZ)'
      },
      components: [
        { name: '4K Optical Drone & CCTV Cameras', badge: '[Optical 4K] • RTSP/H.265', role: 'High-res surface inspection for panel soiling & micro-cracks', tier: 1 },
        { name: 'FLIR Infrared Thermal Sensors', badge: '[Thermal IR] • Radiometric', role: 'Scans temperature differentials for hot-spots & bypass diode faults', tier: 1 },
        { name: 'Inverter SCADA & Pyranometers', badge: '[Modbus RS-485] • SCADA Ingress', role: 'Monitors DC/AC string voltages, currents & solar irradiance', tier: 1 },
        { name: 'Edge AI Vision Gateway', badge: '[NVIDIA Jetson AGX] • CUDA', role: 'RTSP video stream decoding, normalization & frame extraction', tier: 2 },
        { name: 'Field Telemetry IoT Edge Hub', badge: '[MQTT / TLS 1.3] • Modbus Bridge', role: 'Edge telemetry aggregation, sensor buffering & health alerts', tier: 2 },
        { name: 'YOLOv8 Solar Defect Classifier', badge: '[TensorRT / PyTorch] • Deep CNN', role: 'Automated detection of micro-cracks, dust soiling & snail trails', tier: 3 },
        { name: 'Yield Anomaly & Degradation Engine', badge: '[Python / FastAPI] • Analytics Core', role: 'Thermal hotspot severity rating & power loss forecasting', tier: 3 },
        { name: 'Autonomous Robotic Cleaning Controller', badge: '[Actuator Dispatch] • Modbus/TCP', role: 'Triggers dry-sweeper robotic cleaning bots for soiled panels', tier: 3 },
        { name: 'Maintenance Work Order Dispatcher', badge: '[Work Orders] • GPS Tagging', role: 'Routes repair orders with exact panel GPS string coordinates', tier: 3 },
        { name: 'Apache Kafka Solar Event Mesh', badge: '[Kafka] • Partitioned Event Log', role: 'Topics: solar.defects, thermal.alerts, yield.telemetry', tier: 4 },
        { name: 'TimescaleDB Time-Series Metric Store', badge: '[TimescaleDB] • Hypertables', role: 'Sub-second electrical yield, ambient temp & irradiance logs', tier: 5 },
        { name: 'PostgreSQL Asset Registry & Inventory', badge: '[PostgreSQL] • ACID DB', role: 'Panel serial IDs, string topology mappings & maintenance history', tier: 5 },
        { name: 'S3 Defect Image & Thermal Archive', badge: '[AWS S3] • Defect Image Lake', role: 'Raw inspection frames, radiometric heatmaps & audit evidence', tier: 5 },
        { name: 'Solar Plant SCADA & Operations Console', badge: '[Grafana / Web HUD] • Real-Time APM', role: 'Live array string heatmaps, defect triage & inverter status', tier: 6 }
      ],
      protocols: [
        { sourceName: '4K Optical Drone & CCTV Cameras', targetName: 'Edge AI Vision Gateway', protocol: 'RTSP Video Stream' },
        { sourceName: 'FLIR Infrared Thermal Sensors', targetName: 'Edge AI Vision Gateway', protocol: 'Radiometric IR Feed' },
        { sourceName: 'Inverter SCADA & Pyranometers', targetName: 'Field Telemetry IoT Edge Hub', protocol: 'Modbus RS-485' },
        { sourceName: 'Edge AI Vision Gateway', targetName: 'YOLOv8 Solar Defect Classifier', protocol: 'CUDA Shared Memory' },
        { sourceName: 'Field Telemetry IoT Edge Hub', targetName: 'Yield Anomaly & Degradation Engine', protocol: 'MQTT Telemetry' },
        { sourceName: 'YOLOv8 Solar Defect Classifier', targetName: 'Apache Kafka Solar Event Mesh', protocol: 'Publish Defect Event' },
        { sourceName: 'Yield Anomaly & Degradation Engine', targetName: 'Autonomous Robotic Cleaning Controller', protocol: 'Cleaning Trigger' },
        { sourceName: 'Yield Anomaly & Degradation Engine', targetName: 'Maintenance Work Order Dispatcher', protocol: 'Hot-Spot Alarm' },
        { sourceName: 'Apache Kafka Solar Event Mesh', targetName: 'TimescaleDB Time-Series Metric Store', protocol: 'Stream Ingestion' },
        { sourceName: 'Maintenance Work Order Dispatcher', targetName: 'PostgreSQL Asset Registry & Inventory', protocol: 'SQL Log Update' },
        { sourceName: 'YOLOv8 Solar Defect Classifier', targetName: 'S3 Defect Image & Thermal Archive', protocol: 'S3 Image Put' },
        { sourceName: 'TimescaleDB Time-Series Metric Store', targetName: 'Solar Plant SCADA & Operations Console', protocol: 'PromQL / SQL Query' }
      ]
    };
  }

  // 2. Computer Vision & Video Analytics AI Pipelines
  if (/vision|computer vision|yolo|opencv|video analytic|object detection|image recognition/i.test(p)) {
    return {
      title: 'Computer Vision & Deep Learning Video Analytics Platform',
      visualComposition: 'High-Throughput Vision Stream & Inference Architecture (2400x1360)',
      zones: {
        dmzTitle: 'Video Ingest & Edge Preprocessing DMZ',
        meshTitle: 'Deep Neural Detection & Feature Extraction Cluster',
        storageTitle: 'Visual Vector DB & Event Lake'
      },
      components: [
        { name: '4K RTSP IP Cameras', badge: '[RTSP / ONVIF] • 4K Ingest', role: 'Continuous optical video feed capturing raw surveillance frames', tier: 1 },
        { name: 'Video Ingest & Frame Jitter Buffer', badge: '[GStreamer / FFmpeg]', role: 'Hardware-accelerated stream demuxing & keyframe buffering', tier: 1 },
        { name: 'Edge Frame Preprocessor & Normalizer', badge: '[OpenCV / CUDA]', role: 'Color space conversion, contrast stretching & ROI cropping', tier: 2 },
        { name: 'Streaming Ingress Proxy & WebRTC', badge: '[WebRTC / Envoy]', role: 'Ultra low-latency video proxying & authenticated distribution', tier: 2 },
        { name: 'YOLOv8 Real-Time Neural Detector', badge: '[TensorRT] • FP16 Inference', role: 'Sub-15ms object detection, bounding box localization & classification', tier: 3 },
        { name: 'Visual Embedding Vectorizer', badge: '[CLIP / ResNet-50]', role: 'Generates 512-dimensional vector embeddings of detected entities', tier: 3 },
        { name: 'Video Anomaly & Event Classifier', badge: '[FastAPI / PyTorch]', role: 'Temporal event modeling & perimeter boundary violation logic', tier: 3 },
        { name: 'Apache Kafka Video Event Mesh', badge: '[Kafka] • Video Event Log', role: 'Topics: video.frames, detected.objects, security.alerts', tier: 4 },
        { name: 'Qdrant / Milvus Vector Database', badge: '[HNSW Index] • Vector Store', role: 'Similarity matching across billions of visual embeddings', tier: 5 },
        { name: 'PostgreSQL Frame Metadata DB', badge: '[PostgreSQL] • Relational Store', role: 'Bounding box coordinates, detection timestamps & labels', tier: 5 },
        { name: 'S3 Video Clip & Snapshot Lake', badge: '[AWS S3] • Object Store', role: 'Archival of raw H.264 video clips & violation evidence snapshots', tier: 5 },
        { name: 'Real-Time Video Analytics Console', badge: '[React / WebRTC HUD]', role: 'Live multi-camera grid, bounding box overlays & alert triage', tier: 6 }
      ],
      protocols: [
        { sourceName: '4K RTSP IP Cameras', targetName: 'Video Ingest & Frame Jitter Buffer', protocol: 'RTSP Video Feed' },
        { sourceName: 'Video Ingest & Frame Jitter Buffer', targetName: 'Edge Frame Preprocessor & Normalizer', protocol: 'Decoded Frames' },
        { sourceName: 'Edge Frame Preprocessor & Normalizer', targetName: 'YOLOv8 Real-Time Neural Detector', protocol: 'CUDA Shared Mem' },
        { sourceName: 'YOLOv8 Real-Time Neural Detector', targetName: 'Visual Embedding Vectorizer', protocol: 'Cropped Patches' },
        { sourceName: 'YOLOv8 Real-Time Neural Detector', targetName: 'Video Anomaly & Event Classifier', protocol: 'Bounding Boxes' },
        { sourceName: 'Video Anomaly & Event Classifier', targetName: 'Apache Kafka Video Event Mesh', protocol: 'Publish Alert Event' },
        { sourceName: 'Visual Embedding Vectorizer', targetName: 'Qdrant / Milvus Vector Database', protocol: 'gRPC Insert Vector' },
        { sourceName: 'Video Anomaly & Event Classifier', targetName: 'PostgreSQL Frame Metadata DB', protocol: 'SQL Write' },
        { sourceName: 'Video Ingest & Frame Jitter Buffer', targetName: 'S3 Video Clip & Snapshot Lake', protocol: 'S3 Multipart Put' },
        { sourceName: 'PostgreSQL Frame Metadata DB', targetName: 'Real-Time Video Analytics Console', protocol: 'WebSocket Push' }
      ]
    };
  }

  // 3. IoT, SCADA & Industrial Automation
  if (/iot|sensor|scada|plc\b|telemetr|factory|industrial|modbus|mqtt/i.test(p)) {
    return {
      title: 'Industrial IoT & SCADA Telemetry Monitoring Platform',
      visualComposition: 'Industrial Field Edge to Cloud Telemetry Topology (2400x1360)',
      zones: {
        dmzTitle: 'Field Instrumentation & PLC Controller Zone',
        meshTitle: 'Industrial Edge Gateways & Stream Processing Subnet',
        storageTitle: 'Time-Series Historian & Equipment Master DB'
      },
      components: [
        { name: 'Industrial Multi-Sensor Array', badge: '[Sensors] • 4-20mA / I2C', role: 'Vibration, temperature, pressure & flow rate sensor probes', tier: 1 },
        { name: 'Siemens / Allen-Bradley PLC', badge: '[PLC Core] • Ladder Logic', role: 'Real-time hardware machine safety interlocks & cycle control', tier: 1 },
        { name: 'Industrial IoT Edge Gateway', badge: '[MQTT / Sparkplug B]', role: 'Modbus RS-485 / OPC-UA to MQTT protocol conversion', tier: 2 },
        { name: 'Local Edge Buffer & Health Sentinel', badge: '[Edge Rule Engine]', role: 'Zero-latency threshold trip protection & offline store-and-forward', tier: 2 },
        { name: 'Predictive Maintenance Engine', badge: '[Python / ML Worker]', role: 'FFT vibration spectrum analysis & remaining useful life (RUL) modeling', tier: 3 },
        { name: 'SCADA Actuator & Relay Controller', badge: '[Actuator Driver]', role: 'Automated pneumatic valve regulation & variable speed drive throttling', tier: 3 },
        { name: 'Alarm & Notification Dispatcher', badge: '[Alertmanager]', role: 'Instant SMS, radio pager & engineer push alert routing', tier: 3 },
        { name: 'EMQX / Kafka Telemetry Mesh', badge: '[Kafka / EMQX] • MQTT Log', role: 'Partitioned industrial sensor telemetry & alarm stream', tier: 4 },
        { name: 'TimescaleDB / InfluxDB Historian', badge: '[InfluxDB] • Time-Series', role: 'High-frequency compressed process historian metrics', tier: 5 },
        { name: 'PostgreSQL Equipment Master Catalog', badge: '[PostgreSQL] • Asset DB', role: 'Equipment serial numbers, calibration schedules & schematics', tier: 5 },
        { name: 'Factory SCADA Operations Dashboard', badge: '[Grafana / Web SCADA]', role: 'Interactive plant digital twin, OEE gauges & emergency cutoffs', tier: 6 }
      ],
      protocols: [
        { sourceName: 'Industrial Multi-Sensor Array', targetName: 'Industrial IoT Edge Gateway', protocol: 'Modbus RS-485' },
        { sourceName: 'Siemens / Allen-Bradley PLC', targetName: 'Industrial IoT Edge Gateway', protocol: 'OPC-UA TCP' },
        { sourceName: 'Industrial IoT Edge Gateway', targetName: 'Local Edge Buffer & Health Sentinel', protocol: 'Internal IPC' },
        { sourceName: 'Industrial IoT Edge Gateway', targetName: 'EMQX / Kafka Telemetry Mesh', protocol: 'MQTT / TLS 1.3' },
        { sourceName: 'EMQX / Kafka Telemetry Mesh', targetName: 'Predictive Maintenance Engine', protocol: 'Consume Stream' },
        { sourceName: 'Predictive Maintenance Engine', targetName: 'SCADA Actuator & Relay Controller', protocol: 'Safety Trigger' },
        { sourceName: 'Predictive Maintenance Engine', targetName: 'Alarm & Notification Dispatcher', protocol: 'Critical Alarm' },
        { sourceName: 'EMQX / Kafka Telemetry Mesh', targetName: 'TimescaleDB / InfluxDB Historian', protocol: 'Batch Bulk Insert' },
        { sourceName: 'Alarm & Notification Dispatcher', targetName: 'PostgreSQL Equipment Master Catalog', protocol: 'SQL Audit Write' },
        { sourceName: 'TimescaleDB / InfluxDB Historian', targetName: 'Factory SCADA Operations Dashboard', protocol: 'Live Telemetry Query' }
      ]
    };
  }

  // 4. Fintech & Banking
  if (/fintech|bank|payment|wallet|stripe|ledger|fraud|transaction/i.test(p)) {
    return {
      title: 'High-Throughput Fintech Payment Engine & Banking Gateway',
      visualComposition: 'PCI-DSS Compliant Multi-Tier Banking Architecture (2400x1360)',
      zones: {
        dmzTitle: 'Public Ingress DMZ & Tokenization Boundary',
        meshTitle: 'Private Financial Core & ML Risk Scoring Subnet',
        storageTitle: 'Immutable Distributed Ledger & Hardware HSM Vault'
      },
      components: [
        { name: 'Mobile Banking App (iOS / Android)', badge: '[Native Client] • TLS 1.3', role: 'Biometric user authentication & fund transfer initiation', tier: 1 },
        { name: 'Corporate Web Banking Portal', badge: '[Next.js] • HTTPS / WAF', role: 'Multi-signature transaction approvals & treasury management', tier: 1 },
        { name: 'Kong Mutual-TLS API Gateway', badge: '[Kong / Envoy] • Port 443', role: 'mTLS handshake, rate limiting & OAuth2 token validation', tier: 2 },
        { name: 'HSM Tokenization & Key Vault', badge: '[Vault / HSM] • FIPS 140-2', role: 'PCI-DSS tokenization & hardware key signing vault', tier: 2 },
        { name: 'Payment Routing & Orchestrator', badge: '[Go / Fiber] • PCI Engine', role: 'Card network switching, ACH routing & idempotent payment state', tier: 3 },
        { name: 'Real-Time ML Fraud Detection Engine', badge: '[Python / ONNX] • Sub-10ms', role: 'Velocity checks, behavioral anomaly scoring & IP geo analysis', tier: 3 },
        { name: 'Double-Entry Ledger Service', badge: '[Rust / Actix] • ACID Core', role: 'Zero-loss immutable debit/credit financial accounting balances', tier: 3 },
        { name: 'Apache Kafka Financial Event Log', badge: '[Kafka] • Exactly-Once', role: 'Topics: payment.authorized, payment.settled, fraud.flagged', tier: 4 },
        { name: 'CockroachDB Distributed SQL', badge: '[CockroachDB] • Multi-AZ', role: 'Multi-region distributed SQL with strict serializable isolation', tier: 5 },
        { name: 'Redis Secure Token Cache', badge: '[Redis Cluster]', role: 'Sub-millisecond token blacklists & payment idempotency keys', tier: 5 },
        { name: 'Settlement & Audit Dashboard', badge: '[React / APM HUD]', role: 'Real-time financial reconciliation, volume telemetry & regulatory reports', tier: 6 }
      ],
      protocols: [
        { sourceName: 'Mobile Banking App (iOS / Android)', targetName: 'Kong Mutual-TLS API Gateway', protocol: 'HTTPS / TLS 1.3' },
        { sourceName: 'Corporate Web Banking Portal', targetName: 'Kong Mutual-TLS API Gateway', protocol: 'HTTPS / TLS 1.3' },
        { sourceName: 'Kong Mutual-TLS API Gateway', targetName: 'HSM Tokenization & Key Vault', protocol: 'Token Decrypt' },
        { sourceName: 'Kong Mutual-TLS API Gateway', targetName: 'Payment Routing & Orchestrator', protocol: 'gRPC / Protobuf' },
        { sourceName: 'Payment Routing & Orchestrator', targetName: 'Real-Time ML Fraud Detection Engine', protocol: 'Risk Evaluation' },
        { sourceName: 'Payment Routing & Orchestrator', targetName: 'Double-Entry Ledger Service', protocol: 'Post Transaction' },
        { sourceName: 'Payment Routing & Orchestrator', targetName: 'Apache Kafka Financial Event Log', protocol: 'Publish Event' },
        { sourceName: 'Double-Entry Ledger Service', targetName: 'CockroachDB Distributed SQL', protocol: 'ACID Write' },
        { sourceName: 'Payment Routing & Orchestrator', targetName: 'Redis Secure Token Cache', protocol: 'Idempotency Check' },
        { sourceName: 'CockroachDB Distributed SQL', targetName: 'Settlement & Audit Dashboard', protocol: 'Reconciliation Query' }
      ]
    };
  }

  // 5. E-Commerce & Retail Marketplace
  if (/e-com|ecommerce|shop|store|cart|retail|order/i.test(p)) {
    return {
      title: 'Enterprise E-Commerce & Order Orchestration Architecture',
      visualComposition: 'High-Availability Multi-Tier Cloud E-Commerce Mesh (2400x1360)',
      zones: {
        dmzTitle: 'Edge CDN Ingress & API Gateway Subnet',
        meshTitle: 'Private Microservices Mesh (Kubernetes)',
        storageTitle: 'Persistence & Distributed Caching Tier'
      },
      components: [
        { name: 'Customer Web Storefront (Next.js)', badge: '[Web SPA] • HTTPS', role: 'Product search, catalog browsing, shopping cart & checkout', tier: 1 },
        { name: 'Merchant Admin Portal', badge: '[React Admin] • HTTPS', role: 'Catalog management, price overrides & warehouse fulfillment', tier: 1 },
        { name: 'CloudFront CDN & AWS WAF', badge: '[CDN / WAF] • Edge Shield', role: 'DDoS mitigation, TLS termination & static asset caching', tier: 2 },
        { name: 'Kong API Gateway & Auth Proxy', badge: '[Kong] • Ingress Router', role: 'Path routing, JWT validation & dynamic rate limiting', tier: 2 },
        { name: 'Product Catalog & Search Engine', badge: '[Elasticsearch / Go]', role: 'Faceted search, auto-complete & real-time inventory lookup', tier: 3 },
        { name: 'Order Management & Checkout', badge: '[Node.js / TypeScript]', role: 'Saga checkout workflow, promo codes & order lifecycle state', tier: 3 },
        { name: 'Payment & Stripe Gateway Service', badge: '[Go Microservice]', role: 'Payment intent processing, webhook handling & refund routing', tier: 3 },
        { name: 'Inventory & Fulfillment Worker', badge: '[Rust / Actix]', role: 'Real-time stock reservation & shipping carrier label generation', tier: 3 },
        { name: 'Apache Kafka Event Mesh', badge: '[Kafka] • Event Log', role: 'Topics: order.created, payment.success, stock.reserved', tier: 4 },
        { name: 'Primary PostgreSQL Database', badge: '[PostgreSQL] • ACID Store', role: 'Users, orders, line items, payments & customer addresses', tier: 5 },
        { name: 'Redis Cluster Cache', badge: '[Redis] • In-Memory Cache', role: 'Shopping carts, product page caching & flash sale counters', tier: 5 },
        { name: 'Customer Notification Dispatcher', badge: '[Worker] • Twilio / SES', role: 'Transactional confirmation emails & SMS tracking updates', tier: 6 }
      ],
      protocols: [
        { sourceName: 'Customer Web Storefront (Next.js)', targetName: 'CloudFront CDN & AWS WAF', protocol: 'HTTPS' },
        { sourceName: 'CloudFront CDN & AWS WAF', targetName: 'Kong API Gateway & Auth Proxy', protocol: 'Forward Request' },
        { sourceName: 'Kong API Gateway & Auth Proxy', targetName: 'Product Catalog & Search Engine', protocol: 'gRPC' },
        { sourceName: 'Kong API Gateway & Auth Proxy', targetName: 'Order Management & Checkout', protocol: 'gRPC' },
        { sourceName: 'Order Management & Checkout', targetName: 'Payment & Stripe Gateway Service', protocol: 'Process Charge' },
        { sourceName: 'Order Management & Checkout', targetName: 'Inventory & Fulfillment Worker', protocol: 'Reserve Stock' },
        { sourceName: 'Order Management & Checkout', targetName: 'Apache Kafka Event Mesh', protocol: 'Publish order.created' },
        { sourceName: 'Order Management & Checkout', targetName: 'Primary PostgreSQL Database', protocol: 'SQL Write' },
        { sourceName: 'Product Catalog & Search Engine', targetName: 'Redis Cluster Cache', protocol: 'Cache Lookup' },
        { sourceName: 'Apache Kafka Event Mesh', targetName: 'Customer Notification Dispatcher', protocol: 'Consume order.created' }
      ]
    };
  }

  // 6. Healthcare & Hospital Systems
  if (/hospital|health|clinic|patient|doctor|ehr|emr|medical|telehealth/i.test(p)) {
    return {
      title: 'HIPAA-Compliant Healthcare & Hospital Management Architecture',
      visualComposition: 'Secure Zero-Trust Clinical Enterprise Topology (2400x1360)',
      zones: {
        dmzTitle: 'Telehealth & Patient Portal Ingress DMZ',
        meshTitle: 'Clinical Microservices & FHIR Diagnostics Mesh',
        storageTitle: 'Encrypted Healthcare Records & PACS Imaging Lake'
      },
      components: [
        { name: 'Patient Telehealth Mobile App', badge: '[Mobile Client] • HIPAA', role: 'Video doctor appointments, prescription refills & lab view', tier: 1 },
        { name: 'Doctor & Clinical Workstation', badge: '[Clinical Web EMR]', role: 'Patient chart reviews, clinical diagnoses & treatment plans', tier: 1 },
        { name: 'HIPAA Secure Ingress Gateway', badge: '[Envoy Proxy] • Port 443', role: 'End-to-end encryption, audit trail & client certificate verification', tier: 2 },
        { name: 'Identity & Biometric SSO Vault', badge: '[OAuth2 / OIDC]', role: 'Multi-factor authentication & role-based clinical access control', tier: 2 },
        { name: 'Electronic Health Records (EHR)', badge: '[HL7 / FHIR Standard]', role: 'Standardized clinical observations, encounters & vital histories', tier: 3 },
        { name: 'Appointment & Bed Allocation Engine', badge: '[Go / Fiber]', role: 'Operating theatre scheduling & inpatient ICU bed allocation', tier: 3 },
        { name: 'Pharmacy & Lab Diagnostic Engine', badge: '[Java / Spring]', role: 'Electronic prescription safety checks & pathology lab reporting', tier: 3 },
        { name: 'Medical Billing & Insurance Claims', badge: '[FastAPI / Python]', role: 'ICD-10 code matching & real-time insurer claim adjudication', tier: 3 },
        { name: 'Apache Kafka Clinical Event Bus', badge: '[Kafka] • Encrypted Bus', role: 'Topics: lab.ready, patient.admitted, vitals.critical', tier: 4 },
        { name: 'Encrypted Patient PostgreSQL DB', badge: '[PostgreSQL] • AES-256', role: 'Encrypted patient records, demographic info & clinical logs', tier: 5 },
        { name: 'DICOM Medical Imaging Lake (S3)', badge: '[AWS S3] • PACS Store', role: 'High-res X-Ray, MRI, and CT scan radiology storage', tier: 5 },
        { name: 'ICU Vitals & Operations HUD', badge: '[React / WebSocket]', role: 'Real-time bedside cardiac telemetry & nurse station alerts', tier: 6 }
      ],
      protocols: [
        { sourceName: 'Patient Telehealth Mobile App', targetName: 'HIPAA Secure Ingress Gateway', protocol: 'HTTPS / TLS 1.3' },
        { sourceName: 'Doctor & Clinical Workstation', targetName: 'HIPAA Secure Ingress Gateway', protocol: 'mTLS' },
        { sourceName: 'HIPAA Secure Ingress Gateway', targetName: 'Identity & Biometric SSO Vault', protocol: 'Verify Token' },
        { sourceName: 'HIPAA Secure Ingress Gateway', targetName: 'Electronic Health Records (EHR)', protocol: 'FHIR JSON' },
        { sourceName: 'Electronic Health Records (EHR)', targetName: 'Appointment & Bed Allocation Engine', protocol: 'Check Bed' },
        { sourceName: 'Electronic Health Records (EHR)', targetName: 'Pharmacy & Lab Diagnostic Engine', protocol: 'Send e-Rx' },
        { sourceName: 'Electronic Health Records (EHR)', targetName: 'Apache Kafka Clinical Event Bus', protocol: 'Publish Event' },
        { sourceName: 'Electronic Health Records (EHR)', targetName: 'Encrypted Patient PostgreSQL DB', protocol: 'SQL Read/Write' },
        { sourceName: 'Pharmacy & Lab Diagnostic Engine', targetName: 'DICOM Medical Imaging Lake (S3)', protocol: 'Store Image' },
        { sourceName: 'Apache Kafka Clinical Event Bus', targetName: 'ICU Vitals & Operations HUD', protocol: 'WebSocket Push' }
      ]
    };
  }

  // 7. DevOps & CI/CD Pipelines
  if (/devops|ci\/cd|pipeline|jenkins|github actions|argocd|deploy|build|kubernetes cluster/i.test(p)) {
    return {
      title: 'Enterprise DevOps Multi-Stage CI/CD & GitOps Pipeline',
      visualComposition: 'Continuous Delivery & Automated Staging Pipeline (2400x1200)',
      zones: {
        dmzTitle: 'Source Control & Webhook Ingress Stage',
        meshTitle: 'Continuous Integration, Testing & Container Build Runner',
        storageTitle: 'Artifact Registry, GitOps Controller & K8s Cluster'
      },
      components: [
        { name: 'Developer Git Push', badge: '[Git Client] • Commit', role: 'Feature branch commit and Pull Request trigger', tier: 1 },
        { name: 'GitHub / GitLab Webhook Gateway', badge: '[Webhook API] • Ingress', role: 'Payload signature verification and build job triggering', tier: 2 },
        { name: 'GitHub Actions CI Runner', badge: '[Runner Cluster]', role: 'Containerized ephemeral build environment orchestration', tier: 2 },
        { name: 'SonarQube Static Code Quality', badge: '[SonarQube] • AST Audit', role: 'Linting, cyclomatic complexity & code smell evaluation', tier: 3 },
        { name: 'Automated Unit & Integration Tests', badge: '[Jest / PyTest / Go]', role: 'Parallel test suite execution with code coverage gate', tier: 3 },
        { name: 'Trivy & Snyk Vulnerability Scanner', badge: '[Trivy] • SBOM Audit', role: 'Container CVE inspection and secret leak detection', tier: 3 },
        { name: 'Docker Multi-Arch Image Builder', badge: '[Docker Buildx]', role: 'Builds OCI-compliant container images for ARM64/AMD64', tier: 3 },
        { name: 'Harbor / ECR Container Registry', badge: '[ECR] • Signed Images', role: 'Secure image repository with Cosign signature verification', tier: 5 },
        { name: 'ArgoCD GitOps Synchronizer', badge: '[ArgoCD] • GitOps', role: 'Reconciles desired Git manifests with live Kubernetes cluster', tier: 5 },
        { name: 'Kubernetes Production Cluster', badge: '[K8s Pods] • Multi-Node', role: 'Zero-downtime rolling canary release with health checks', tier: 5 },
        { name: 'Prometheus Canary Rollback Controller', badge: '[Prometheus] • APM', role: 'Monitors HTTP 5xx error rate and triggers instant rollback', tier: 6 }
      ],
      protocols: [
        { sourceName: 'Developer Git Push', targetName: 'GitHub / GitLab Webhook Gateway', protocol: 'git push (SSH)' },
        { sourceName: 'GitHub / GitLab Webhook Gateway', targetName: 'GitHub Actions CI Runner', protocol: 'Trigger Webhook' },
        { sourceName: 'GitHub Actions CI Runner', targetName: 'SonarQube Static Code Quality', protocol: 'Static Analysis' },
        { sourceName: 'SonarQube Static Code Quality', targetName: 'Automated Unit & Integration Tests', protocol: 'Pass Gate' },
        { sourceName: 'Automated Unit & Integration Tests', targetName: 'Trivy & Snyk Vulnerability Scanner', protocol: 'Security Gate' },
        { sourceName: 'Trivy & Snyk Vulnerability Scanner', targetName: 'Docker Multi-Arch Image Builder', protocol: 'Build Container' },
        { sourceName: 'Docker Multi-Arch Image Builder', targetName: 'Harbor / ECR Container Registry', protocol: 'Push Image' },
        { sourceName: 'Harbor / ECR Container Registry', targetName: 'ArgoCD GitOps Synchronizer', protocol: 'Image Digest' },
        { sourceName: 'ArgoCD GitOps Synchronizer', targetName: 'Kubernetes Production Cluster', protocol: 'kubectl apply' },
        { sourceName: 'Kubernetes Production Cluster', targetName: 'Prometheus Canary Rollback Controller', protocol: 'Metrics Scrape' }
      ]
    };
  }

  // 8. AI Agentic RAG Platform
  if (/rag|llm|agent|embedding|vector|langchain|llamaindex|ai system/i.test(p)) {
    return {
      title: 'Production AI Agentic RAG & Multi-Modal LLM Architecture',
      visualComposition: 'Dense Vector Ingestion & Context Compression Pipeline (2400x1360)',
      zones: {
        dmzTitle: 'Multi-Modal Ingestion & Streaming Client Layer',
        meshTitle: 'Document Chunking, Reranking & LLM Reasoning Core',
        storageTitle: 'HNSW Vector DB, Cache & Model Memory Tier'
      },
      components: [
        { name: 'Multi-Modal Document Ingest', badge: '[PDF / Web / Audio]', role: 'Ingests documents, API specs, spreadsheets & web pages', tier: 1 },
        { name: 'Streaming Client & Web UI', badge: '[Next.js / SSE]', role: 'Low-latency streaming response delivery to user interface', tier: 1 },
        { name: 'Semantic Chunking & Parser Engine', badge: '[Unstructured.io]', role: 'Hierarchy-aware parsing & recursive character chunking', tier: 2 },
        { name: 'Dense Embedding Generator', badge: '[OpenAI / text-3-large]', role: 'Generates 1536-dim semantic vector embeddings', tier: 2 },
        { name: 'Cross-Encoder Hybrid Reranker', badge: '[Cohere Rerank / BGE]', role: 'Precision re-scoring of dense vector and BM25 search results', tier: 3 },
        { name: 'Context Window Compressor & Pruner', badge: '[Token Optimizer]', role: 'Strips redundant context to maximize LLM reasoning density', tier: 3 },
        { name: 'LLM Reasoning Core (Claude / GPT-4)', badge: '[LLM Reasoner]', role: 'Chain-of-thought architectural reasoning & code synthesis', tier: 3 },
        { name: 'NeMo Guardrails & Hallucination Filter', badge: '[Guardrails / Safety]', role: 'Validates output against reference documents for factual truth', tier: 3 },
        { name: 'Qdrant / Pinecone Vector DB', badge: '[HNSW Vector DB]', role: 'Cosine similarity search with metadata payload filtering', tier: 5 },
        { name: 'Redis Conversation & Prompt Cache', badge: '[Redis Cluster]', role: 'Semantic caching of popular prompts & agent conversation state', tier: 5 }
      ],
      protocols: [
        { sourceName: 'Multi-Modal Document Ingest', targetName: 'Semantic Chunking & Parser Engine', protocol: 'Raw File Stream' },
        { sourceName: 'Semantic Chunking & Parser Engine', targetName: 'Dense Embedding Generator', protocol: 'Text Chunks' },
        { sourceName: 'Dense Embedding Generator', targetName: 'Qdrant / Pinecone Vector DB', protocol: 'Insert Vectors' },
        { sourceName: 'Streaming Client & Web UI', targetName: 'Cross-Encoder Hybrid Reranker', protocol: 'User Prompt' },
        { sourceName: 'Cross-Encoder Hybrid Reranker', targetName: 'Qdrant / Pinecone Vector DB', protocol: 'Similarity Query' },
        { sourceName: 'Cross-Encoder Hybrid Reranker', targetName: 'Context Window Compressor & Pruner', protocol: 'Top-K Chunks' },
        { sourceName: 'Context Window Compressor & Pruner', targetName: 'LLM Reasoning Core (Claude / GPT-4)', protocol: 'Enriched Context' },
        { sourceName: 'LLM Reasoning Core (Claude / GPT-4)', targetName: 'NeMo Guardrails & Hallucination Filter', protocol: 'Draft Response' },
        { sourceName: 'NeMo Guardrails & Hallucination Filter', targetName: 'Streaming Client & Web UI', protocol: 'Validated SSE Stream' },
        { sourceName: 'LLM Reasoning Core (Claude / GPT-4)', targetName: 'Redis Conversation & Prompt Cache', protocol: 'Save State' }
      ]
    };
  }

  // 9. Universal Clean Architecture (Fallback for general prompts)
  return {
    title: title || 'Enterprise Microservices & Cloud Platform Architecture',
    visualComposition: 'Multi-Tier Enterprise Cloud Microservices Architecture (2400x1200)',
    zones: {
      dmzTitle: 'DMZ & Public Edge Ingress Subnet',
      meshTitle: 'Private Application Subnet — Microservices Cluster (K8s)',
      storageTitle: 'Persistence & Distributed Storage Tier (Multi-AZ Encrypted)'
    },
    components: [
      { name: 'Web Single Page App', badge: '[React / Next.js] • HTTPS', role: 'Client interface with responsive design & stateful UI', tier: 1 },
      { name: 'Mobile Native Client', badge: '[iOS / Android] • HTTPS', role: 'Native mobile client with push notification support', tier: 1 },
      { name: 'CloudFront CDN & Edge WAF', badge: '[CDN / WAF] • Port 443', role: 'DDoS protection, TLS termination & edge caching', tier: 1 },
      { name: 'Kong API Gateway & Router', badge: '[Kong / Envoy] • Ingress', role: 'Dynamic path routing, rate limiting & JWT validation', tier: 2 },
      { name: 'Auth & IAM Identity Service', badge: '[OAuth2 / OIDC]', role: 'Token issuance, permission checks & session validation', tier: 2 },
      { name: 'Core Application Microservice', badge: '[Go / Fiber] • Port 8080', role: 'Primary domain business logic & state workflows', tier: 3 },
      { name: 'Processing & Integration Worker', badge: '[Node.js / TypeScript]', role: 'Background task execution & third-party integrations', tier: 3 },
      { name: 'Notification & Webhook Dispatcher', badge: '[Python / Worker]', role: 'Transactional email, SMS alerts & partner webhook dispatch', tier: 3 },
      { name: 'Apache Kafka Event Mesh', badge: '[Kafka] • Event Log', role: 'High-throughput asynchronous publish/subscribe event routing', tier: 4 },
      { name: 'Primary PostgreSQL Database', badge: '[PostgreSQL] • ACID Store', role: 'Multi-AZ replicated relational database with ACID guarantees', tier: 5 },
      { name: 'Redis Cluster Cache', badge: '[Redis Cluster]', role: 'Sub-millisecond query caching, rate limit keys & session store', tier: 5 },
      { name: 'S3 Object Store / Lakehouse', badge: '[AWS S3] • Parquet Lake', role: 'Archival of raw files, audit logs & analytical data', tier: 5 },
      { name: 'Prometheus & Grafana APM', badge: '[Prometheus / Grafana]', role: 'Cluster telemetry, distributed tracing & APM alertmanager', tier: 6 }
    ],
    protocols: [
      { sourceName: 'Web Single Page App', targetName: 'Kong API Gateway & Router', protocol: 'HTTPS' },
      { sourceName: 'Mobile Native Client', targetName: 'Kong API Gateway & Router', protocol: 'HTTPS' },
      { sourceName: 'Kong API Gateway & Router', targetName: 'Auth & IAM Identity Service', protocol: 'Validate JWT' },
      { sourceName: 'Kong API Gateway & Router', targetName: 'Core Application Microservice', protocol: 'gRPC / Protobuf' },
      { sourceName: 'Core Application Microservice', targetName: 'Processing & Integration Worker', protocol: 'Dispatch Task' },
      { sourceName: 'Core Application Microservice', targetName: 'Apache Kafka Event Mesh', protocol: 'Publish Event' },
      { sourceName: 'Apache Kafka Event Mesh', targetName: 'Notification & Webhook Dispatcher', protocol: 'Consume Event' },
      { sourceName: 'Core Application Microservice', targetName: 'Primary PostgreSQL Database', protocol: 'SQL Read/Write' },
      { sourceName: 'Core Application Microservice', targetName: 'Redis Cluster Cache', protocol: 'Fast Cache' },
      { sourceName: 'Notification & Webhook Dispatcher', targetName: 'S3 Object Store / Lakehouse', protocol: 'Audit Log Sync' },
      { sourceName: 'Core Application Microservice', targetName: 'Prometheus & Grafana APM', protocol: 'Metrics Scrape' }
    ]
  };
}

interface SqlTableColumn {
  name: string;
  type: string;
  isPk?: boolean;
  isFk?: boolean;
  refTable?: string;
  refCol?: string;
}

interface SqlTable {
  name: string;
  columns: SqlTableColumn[];
}

export function parseSqlSchemaToDiagram(text: string): { xml: string; description: string } | null {
  const tableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:`|"|\[)?([a-zA-Z0-9_]+)(?:`|"|\])?\s*\(([\s\S]*?)\)(?:;|\s*$)/gi;
  const tables: SqlTable[] = [];
  let match: RegExpExecArray | null;

  while ((match = tableRegex.exec(text)) !== null) {
    const tableName = match[1].trim();
    const body = match[2];

    const lines = body.split('\n').map((l) => l.trim().replace(/,$/, '')).filter(Boolean);
    const columns: SqlTableColumn[] = [];

    for (const line of lines) {
      if (/^\s*(?:PRIMARY\s+KEY|FOREIGN\s+KEY|KEY|INDEX|CONSTRAINT|UNIQUE)\b/i.test(line)) {
        // Table level constraint
        const fkMatch = line.match(/FOREIGN\s+KEY\s*\((?:`|"|\[)?([a-zA-Z0-9_]+)(?:`|"|\])?\)\s*REFERENCES\s*(?:`|"|\[)?([a-zA-Z0-9_]+)(?:`|"|\])?\s*\((?:`|"|\[)?([a-zA-Z0-9_]+)(?:`|"|\])?\)/i);
        if (fkMatch) {
          const colName = fkMatch[1];
          const targetTable = fkMatch[2];
          const targetCol = fkMatch[3];
          const col = columns.find((c) => c.name.toLowerCase() === colName.toLowerCase());
          if (col) {
            col.isFk = true;
            col.refTable = targetTable;
            col.refCol = targetCol;
          }
        }
        const pkMatch = line.match(/PRIMARY\s+KEY\s*\((?:`|"|\[)?([a-zA-Z0-9_]+)(?:`|"|\])?\)/i);
        if (pkMatch) {
          const pkColName = pkMatch[1];
          const col = columns.find((c) => c.name.toLowerCase() === pkColName.toLowerCase());
          if (col) col.isPk = true;
        }
        continue;
      }

      const colMatch = line.match(/^(?:`|"|\[)?([a-zA-Z0-9_]+)(?:`|"|\])?\s+([a-zA-Z0-9_()]+)([\s\S]*)$/i);
      if (colMatch) {
        const cName = colMatch[1];
        const cType = colMatch[2];
        const cRest = colMatch[3] || '';

        const isPk = /PRIMARY\s+KEY/i.test(cRest) || cName.toLowerCase() === 'id' || cName.toLowerCase() === `${tableName.toLowerCase()}_id`;
        const fkInline = cRest.match(/REFERENCES\s+(?:`|"|\[)?([a-zA-Z0-9_]+)(?:`|"|\])?\s*\((?:`|"|\[)?([a-zA-Z0-9_]+)(?:`|"|\])?\)/i);

        let refTable: string | undefined;
        let refCol: string | undefined;
        let isFk = false;

        if (fkInline) {
          isFk = true;
          refTable = fkInline[1];
          refCol = fkInline[2];
        } else if (cName.endsWith('_id') && cName.toLowerCase() !== 'id') {
          refTable = cName.slice(0, -3);
          isFk = true;
        }

        columns.push({
          name: cName,
          type: cType,
          isPk,
          isFk,
          refTable,
          refCol
        });
      }
    }

    if (columns.length > 0) {
      tables.push({
        name: tableName,
        columns
      });
    }
  }

  if (tables.length === 0) return null;

  const colsCount = Math.min(tables.length, 3);
  const tableWidth = 260;
  const colPitchX = 320;
  const rowPitchY = 280;
  const totalWidth = Math.max(1000, colsCount * colPitchX + 160);
  const totalRows = Math.ceil(tables.length / colsCount);
  const totalHeight = Math.max(600, totalRows * rowPitchY + 140);

  let nodesXml = '';
  let edgesXml = '';
  const tableIdMap: Record<string, string> = {};

  tables.forEach((table, idx) => {
    const tableId = `tbl_${idx + 1}`;
    tableIdMap[table.name.toLowerCase()] = tableId;
    tableIdMap[`${table.name.toLowerCase()}s`] = tableId;

    const colIdx = idx % colsCount;
    const rowIdx = Math.floor(idx / colsCount);

    const x = 60 + colIdx * colPitchX;
    const y = 80 + rowIdx * rowPitchY;
    const tableHeight = Math.max(140, 45 + table.columns.length * 24);

    let rowsHtml = '';
    table.columns.forEach((col) => {
      const keyBadge = col.isPk
        ? '&lt;font color=&quot;#d97706&quot;&gt;&lt;b&gt;[PK]&lt;/b&gt;&lt;/font&gt; '
        : col.isFk
        ? '&lt;font color=&quot;#2563eb&quot;&gt;&lt;b&gt;[FK]&lt;/b&gt;&lt;/font&gt; '
        : '&amp;nbsp;&amp;nbsp;&amp;nbsp;&amp;nbsp;';
      rowsHtml += `&lt;tr&gt;&lt;td style=&quot;padding: 3px 6px; text-align: left; font-size: 11px;&quot;&gt;${keyBadge}&lt;b&gt;${escapeXml(col.name)}&lt;/b&gt;&lt;/td&gt;&lt;td style=&quot;padding: 3px 6px; text-align: right; font-size: 10px; color: #64748b;&quot;&gt;${escapeXml(col.type)}&lt;/td&gt;&lt;/tr&gt;`;
    });

    const tableLabel = `&lt;table style=&quot;width: 100%; border-collapse: collapse;&quot;&gt;&lt;tr&gt;&lt;th colspan=&quot;2&quot; style=&quot;background: #0284c7; color: #ffffff; padding: 6px; font-size: 12px; font-weight: bold; text-align: center; border-radius: 4px 4px 0 0;&quot;&gt;${escapeXml(table.name.toUpperCase())}&lt;/th&gt;&lt;/tr&gt;${rowsHtml}&lt;/table&gt;`;

    nodesXml += `
        <mxCell id="${tableId}" value="${tableLabel}" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#ffffff;strokeColor=#0284c7;strokeWidth=2;overflow=hidden;shadow=1;" vertex="1" parent="1">
          <mxGeometry x="${x}" y="${y}" width="${tableWidth}" height="${tableHeight}" as="geometry" />
        </mxCell>`;
  });

  // Connect Foreign Keys to Referenced Tables
  let edgeCounter = 1;
  tables.forEach((table, tIdx) => {
    const srcId = `tbl_${tIdx + 1}`;
    table.columns.forEach((col) => {
      if (col.isFk && col.refTable) {
        const targetId = tableIdMap[col.refTable.toLowerCase()] || tableIdMap[`${col.refTable.toLowerCase()}s`];
        if (targetId && targetId !== srcId) {
          edgesXml += `
        <mxCell id="fk_${edgeCounter++}" value="${escapeXml(col.name)}" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=#2563eb;strokeWidth=2;fontSize=10;fontColor=#1e40af;labelBackgroundColor=#ffffff;labelBorderColor=none;exitX=0;exitY=0.5;entryX=1;entryY=0.5;" edge="1" parent="1" source="${srcId}" target="${targetId}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
        }
      }
    });
  });

  const xml = wrapInMxfile('Database ERD Schema', totalWidth, totalHeight, nodesXml, edgesXml);
  return {
    xml,
    description: `Parsed SQL DDL and compiled relational **Database ERD Schema** with ${tables.length} tables and relational foreign key connections.`
  };
}
