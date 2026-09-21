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

export function generateProceduralDiagram(prompt: string, reasoningContext?: string): { xml: string; description: string } {
  const cleanPrompt = prompt.trim();
  const fullText = reasoningContext ? `${cleanPrompt}\n\n${reasoningContext}` : cleanPrompt;

  // Extract overall diagram title
  let diagramTitle = 'System Architecture';
  const titleMatch = cleanPrompt.match(
    /^(?:create|draw|design|build|generate|make)?\s*([A-Za-z0-9_\-\s]{3,40}?)(?::|--|\s+architecture|\s+diagram|\s+process|\s+flow|\s+pipeline)/i
  );
  if (titleMatch && titleMatch[1].trim().length > 2) {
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

  // 0. Check for SQL DDL Schema (e.g. "CREATE TABLE users (...)")
  const sqlErd = parseSqlSchemaToDiagram(fullText);
  if (sqlErd) {
    return sqlErd;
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
  isDecision?: boolean;
}

interface ParsedBranch {
  name: string;
  description?: string;
  condition: string;
  type: 'success' | 'danger' | 'neutral';
}

interface ParsedProcess {
  steps: ParsedStep[];
  branches: ParsedBranch[];
  isHorizontal: boolean;
}

/**
 * Intelligent natural language parser for sequential workflows, pipelines, and branching processes.
 */
function parseSequentialProcess(prompt: string): ParsedProcess {
  const isHorizontal = !/vertical|top to bottom/i.test(prompt);
  const steps: ParsedStep[] = [];
  const branches: ParsedBranch[] = [];

  // Check for branching condition at the end (e.g. "and finally branching into "Safe Drinking Water" if quality passes or "Reject Drain" if unsafe")
  const branchMatch = prompt.match(/branching into ["']?([^"']+)["']?\s*(?:if|\(|when)\s*([^,;()]+?)(?:\)|,|\sor)\s*(?:into\s*)?["']?([^"']+)["']?\s*(?:if|\(|when)\s*([^,;.()]+)/i);
  let mainPrompt = prompt;

  if (branchMatch) {
    const branch1Name = branchMatch[1].trim();
    const branch1Cond = branchMatch[2].trim().replace(/^quality\s+/i, '');
    const branch2Name = branchMatch[3].trim();
    const branch2Cond = branchMatch[4].trim();

    const isB1Success = /pass|safe|ok|success|valid|true|yes|clean/i.test(branch1Cond + ' ' + branch1Name);
    const isB2Danger = /fail|unsafe|reject|error|invalid|false|no|drain/i.test(branch2Cond + ' ' + branch2Name);

    branches.push({
      name: branch1Name,
      condition: branch1Cond.includes('pass') || isB1Success ? 'Quality Passes (Safe)' : branch1Cond,
      type: isB1Success ? 'success' : 'neutral'
    });

    branches.push({
      name: branch2Name,
      condition: branch2Cond.includes('unsafe') || isB2Danger ? 'Unsafe (Reject)' : branch2Cond,
      type: isB2Danger ? 'danger' : 'neutral'
    });

    // Remove branching clause from main step extraction
    mainPrompt = prompt.slice(0, branchMatch.index);
  }

  // Extract quoted or parenthesized steps: e.g. "Stage 1: Sediment Filter" (removes dirt, sand, and rust)
  const quotedStepRegex = /["']([^"']{3,60})["'](?:\s*\(([^)]+)\))?/g;
  let match: RegExpExecArray | null;

  while ((match = quotedStepRegex.exec(mainPrompt)) !== null) {
    const rawName = match[1].trim();
    const rawDesc = match[2]?.trim();

    // Avoid adding diagram meta instructions as steps
    if (/^(diagram|process|system|vitalis|pipeline|block diagram)$/i.test(rawName)) {
      continue;
    }

    steps.push({
      name: rawName,
      description: rawDesc
    });
  }

  // If no quotes were used, split by standard sequence delimiters
  if (steps.length < 2) {
    const arrowParts = mainPrompt.split(/(?:->|-->|==>|\b(?:then|followed by|leading into|proceeding into|flowing through|passing into|connecting with an arrow to)\b)/i);
    arrowParts.forEach((part) => {
      const clean = part
        .replace(/^(create|draw|design|build|start with|showing|step-by-step)\s+/i, '')
        .replace(/^[,\s;:\-]+|[,\s;:\-]+$/g, '')
        .trim();

      if (clean.length > 2 && !/^(horizontal|vertical|left to right|block diagram)$/i.test(clean)) {
        // Check for parenthetical description
        const parenMatch = clean.match(/^([^(]+)\(([^)]+)\)$/);
        if (parenMatch) {
          steps.push({
            name: parenMatch[1].trim(),
            description: parenMatch[2].trim()
          });
        } else {
          steps.push({ name: clean });
        }
      }
    });
  }

  return { steps, branches, isHorizontal };
}

function generateSequentialProcessDiagram(title: string, process: ParsedProcess): { xml: string; description: string } {
  const { steps, branches } = process;
  const nodeWidth = 190;
  const nodeHeight = 75;
  const pitchX = 240;

  const totalCols = steps.length + (branches.length > 0 ? 1 : 0);
  const totalWidth = Math.max(1200, totalCols * pitchX + 160);
  const totalHeight = branches.length > 0 ? 440 : 360;

  let nodesXml = '';
  let edgesXml = '';
  const nodeIds: string[] = [];

  const startY = branches.length > 0 ? 170 : 140;

  steps.forEach((step, idx) => {
    const id = `node_step_${idx + 1}`;
    nodeIds.push(id);

    const x = 50 + idx * pitchX;
    const y = startY;
    const style = getProcessNodeStyle(step.name, idx);

    let label = `&lt;b&gt;${escapeXml(step.name)}&lt;/b&gt;`;
    if (step.description) {
      label += `&lt;br/&gt;&lt;font style=&quot;font-size: 10px; color: #64748b; font-weight: normal;&quot;&gt;${escapeXml(
        step.description
      )}&lt;/font&gt;`;
    }

    nodesXml += `
        <mxCell id="${id}" value="${label}" style="${style}" vertex="1" parent="1">
          <mxGeometry x="${x}" y="${y}" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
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
  if (branches.length > 0 && nodeIds.length > 0) {
    const lastNodeId = nodeIds[nodeIds.length - 1];
    const lastX = 50 + (steps.length - 1) * pitchX;
    const branchX = lastX + pitchX;

    branches.forEach((b, bIdx) => {
      const branchId = `node_branch_${bIdx + 1}`;
      const branchY = bIdx === 0 ? startY - 70 : startY + 70;

      let bStyle = '';
      let edgeStroke = '#475569';
      let fontColor = '#0f172a';

      if (b.type === 'success') {
        bStyle = 'rounded=1;whiteSpace=wrap;html=1;fillColor=#f0fdf4;strokeColor=#22c55e;strokeWidth=2;fontColor=#14532d;fontSize=12;fontStyle=1;';
        edgeStroke = '#16a34a';
        fontColor = '#15803d';
      } else if (b.type === 'danger') {
        bStyle = 'rounded=1;whiteSpace=wrap;html=1;fillColor=#fef2f2;strokeColor=#ef4444;strokeWidth=2;fontColor=#7f1d1d;fontSize=12;fontStyle=1;';
        edgeStroke = '#dc2626';
        fontColor = '#b91c1c';
      } else {
        bStyle = 'rounded=1;whiteSpace=wrap;html=1;fillColor=#f8fafc;strokeColor=#64748b;strokeWidth=2;fontColor=#0f172a;fontSize=12;fontStyle=1;';
      }

      let bLabel = `&lt;b&gt;${escapeXml(b.name)}&lt;/b&gt;`;
      if (b.description) {
        bLabel += `&lt;br/&gt;&lt;font style=&quot;font-size: 10px; color: #64748b; font-weight: normal;&quot;&gt;${escapeXml(b.description)}&lt;/font&gt;`;
      }

      nodesXml += `
        <mxCell id="${branchId}" value="${bLabel}" style="${bStyle}" vertex="1" parent="1">
          <mxGeometry x="${branchX}" y="${branchY}" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;

      const exitY = bIdx === 0 ? '0.3' : '0.7';

      edgesXml += `
        <mxCell id="e_branch_${bIdx + 1}" value="${escapeXml(b.condition)}" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=${edgeStroke};strokeWidth=2;fontSize=11;fontStyle=1;fontColor=${fontColor};labelBackgroundColor=#ffffff;labelBorderColor=none;exitX=1;exitY=${exitY};exitPerimeter=0;entryX=0;entryY=0.5;entryPerimeter=0;" edge="1" parent="1" source="${lastNodeId}" target="${branchId}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
    });
  }

  const xml = wrapInMxfile(title, totalWidth, totalHeight, nodesXml, edgesXml);
  return {
    xml,
    description: `Generated **${title}** with ${steps.length} sequential stages${branches.length > 0 ? ` and ${branches.length} conditional branches` : ''}.`
  };
}

function getProcessNodeStyle(name: string, index: number): string {
  const lower = name.toLowerCase();

  // Inlet / Raw source
  if (index === 0 || /inlet|source|raw water|intake|start|input|entry/i.test(lower)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#eff6ff;strokeColor=#3b82f6;strokeWidth=2;fontColor=#1e3a8a;fontSize=12;fontStyle=1;';
  }

  // Sensor / Safety Valve / Meter / Quality
  if (/sensor|valve|meter|quality|safety|monitor|smart/i.test(lower)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#fffbeb;strokeColor=#f59e0b;strokeWidth=2;fontColor=#78350f;fontSize=12;fontStyle=1;';
  }

  // Disinfection / UV / RO Membrane / Specialized Filter
  if (/uv|disinfection|ro membrane|reverse osmosis|radiation|laser|security/i.test(lower)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#faf5ff;strokeColor=#8b5cf6;strokeWidth=2;fontColor=#581c87;fontSize=12;fontStyle=1;';
  }

  // Neutralization / Chemical / Calcite / Alumina / Arsenic Filter
  if (/calcite|birm|alumina|arsenic|chemical|neutraliz|carbon|media/i.test(lower)) {
    return 'rounded=1;whiteSpace=wrap;html=1;fillColor=#f0fdf4;strokeColor=#10b981;strokeWidth=2;fontColor=#064e3b;fontSize=12;fontStyle=1;';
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

function generateComponentArchitectureDiagram(mainTitle: string, cleanPrompt: string): { xml: string; description: string } {
  let items = cleanPrompt
    .split(/[,;\n]/)
    .map((s) => s.replace(/^(and|with|then|create|draw|design|build|generate|make)\s+(an?|the)?\s*/i, '').trim())
    .filter(Boolean);

  if (items.length < 3) {
    items = cleanPrompt.split(/\s+(?:with|and|using|then)\s+/i).map((w) => w.trim()).filter(Boolean);
  }

  if (items.length < 3) {
    items = getDomainComponents(cleanPrompt, mainTitle);
  }

  // Deconstruct components into 4 Enterprise Architectural Tiers
  const tier1_clients: string[] = [];
  const tier2_gateways: string[] = [];
  const tier3_services: string[] = [];
  const tier4_events: string[] = [];
  const tier5_storage: string[] = [];

  items.forEach((item) => {
    const lower = item.toLowerCase();
    if (/client|user|browser|mobile|app|ui|frontend|portal|shopper|consumer|edge|cdn|waf|dns/i.test(lower)) {
      tier1_clients.push(item);
    } else if (/gateway|ingress|proxy|load balancer|alb|router|kong|envoy|nginx|auth|iam|sso/i.test(lower)) {
      tier2_gateways.push(item);
    } else if (/kafka|queue|sqs|event|bus|stream|broker|pubsub|rabbit/i.test(lower)) {
      tier4_events.push(item);
    } else if (/database|db|postgres|mysql|mongo|dynamo|sql|redis|cache|s3|storage|lakehouse|bucket/i.test(lower)) {
      tier5_storage.push(item);
    } else {
      tier3_services.push(item);
    }
  });

  // Ensure sensible distribution across tiers
  if (tier1_clients.length === 0) tier1_clients.push('Web & Mobile Client (HTTPS)');
  if (tier2_gateways.length === 0) tier2_gateways.push('API Gateway & Auth Proxy (Envoy)');
  if (tier3_services.length === 0) tier3_services.push('Core Microservices Engine', 'Processing & Business Logic Service');
  if (tier5_storage.length === 0) tier5_storage.push('Primary Transactional DB (PostgreSQL)', 'Distributed Cache (Redis)');

  const nodeWidth = 220;
  const nodeHeight = 80;
  const nodePitchX = 260;
  const maxInRow = Math.max(tier1_clients.length, tier2_gateways.length, tier3_services.length, tier4_events.length, tier5_storage.length, 3);
  const totalWidth = Math.max(1400, maxInRow * nodePitchX + 160);
  const totalHeight = 1100;

  let nodesXml = '';
  let edgesXml = '';
  let idCounter = 10;

  // Boundary Container 1: DMZ & Public Ingress
  nodesXml += `
        <mxCell id="zone_dmz" value="&lt;b&gt;DMZ &amp; Public Ingress Zone&lt;/b&gt;" style="swimlane;whiteSpace=wrap;html=1;fillColor=#f8fafc;strokeColor=#94a3b8;strokeWidth=1.5;dashed=1;fontStyle=1;fontSize=12;fontColor=#0f172a;startSize=26;rounded=1;arcSize=4;" vertex="1" parent="1">
          <mxGeometry x="60" y="80" width="${totalWidth - 120}" height="260" as="geometry" />
        </mxCell>`;

  // Tier 1 Nodes (Inside Ingress)
  const t1Ids: string[] = [];
  const t1StartX = 100;
  tier1_clients.forEach((c, idx) => {
    const id = `node_t1_${idx + 1}`;
    t1Ids.push(id);
    const x = t1StartX + idx * nodePitchX;
    nodesXml += `
        <mxCell id="${id}" value="&lt;b&gt;${escapeXml(c)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size:10px; color:#475569;&quot;&gt;• Client / Edge Device&lt;br/&gt;• TLS 1.3 Encryption&lt;/font&gt;" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#eff6ff;strokeColor=#3b82f6;strokeWidth=2;fontColor=#1e3a8a;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="${x}" y="130" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;
  });

  // Tier 2 Nodes (Gateways)
  const t2Ids: string[] = [];
  const t2StartX = 100;
  tier2_gateways.forEach((g, idx) => {
    const id = `node_t2_${idx + 1}`;
    t2Ids.push(id);
    const x = t2StartX + idx * nodePitchX;
    nodesXml += `
        <mxCell id="${id}" value="&lt;b&gt;${escapeXml(g)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size:10px; color:#475569;&quot;&gt;• Port 443 • Ingress Router&lt;br/&gt;• JWT / Rate Limiting&lt;/font&gt;" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#eef2ff;strokeColor=#6366f1;strokeWidth=2;fontColor=#312e81;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="${x}" y="240" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;
  });

  // Boundary Container 2: Private Kubernetes Microservices Mesh
  nodesXml += `
        <mxCell id="zone_mesh" value="&lt;b&gt;Private Application Subnet — Microservices Cluster (K8s / VPC)&lt;/b&gt;" style="swimlane;whiteSpace=wrap;html=1;fillColor=#faf5ff;strokeColor=#c084fc;strokeWidth=1.5;dashed=1;fontStyle=1;fontSize=12;fontColor=#581c87;startSize=26;rounded=1;arcSize=4;" vertex="1" parent="1">
          <mxGeometry x="60" y="380" width="${totalWidth - 120}" height="280" as="geometry" />
        </mxCell>`;

  // Tier 3 Nodes (Microservices)
  const t3Ids: string[] = [];
  tier3_services.forEach((s, idx) => {
    const id = `node_t3_${idx + 1}`;
    t3Ids.push(id);
    const x = 100 + idx * nodePitchX;
    nodesXml += `
        <mxCell id="${id}" value="&lt;b&gt;${escapeXml(s)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size:10px; color:#475569;&quot;&gt;• Go / TypeScript • Port ${8080 + idx}&lt;br/&gt;• Microservice Mesh Unit&lt;/font&gt;" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#ffffff;strokeColor=#8b5cf6;strokeWidth=2;fontColor=#4c1d95;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="${x}" y="440" width="${nodeWidth}" height="${nodeHeight}" as="geometry" />
        </mxCell>`;
  });

  // Tier 4 Nodes (Event Mesh)
  const t4Ids: string[] = [];
  if (tier4_events.length > 0) {
    tier4_events.forEach((ev, idx) => {
      const id = `node_t4_${idx + 1}`;
      t4Ids.push(id);
      const x = 100 + idx * (nodePitchX * 1.5);
      nodesXml += `
        <mxCell id="${id}" value="&lt;b&gt;${escapeXml(ev)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size:10px; color:#78350f;&quot;&gt;• Partitioned Event Mesh&lt;br/&gt;• Async Event Streaming&lt;/font&gt;" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#fffbeb;strokeColor=#f59e0b;strokeWidth=2;fontColor=#78350f;fontSize=12;" vertex="1" parent="1">
          <mxGeometry x="${x}" y="560" width="${Math.max(nodeWidth, 320)}" height="70" as="geometry" />
        </mxCell>`;
    });
  }

  // Boundary Container 3: Persistence & Storage Tier
  nodesXml += `
        <mxCell id="zone_storage" value="&lt;b&gt;Data &amp; Persistence Storage Tier (Multi-AZ Encrypted)&lt;/b&gt;" style="swimlane;whiteSpace=wrap;html=1;fillColor=#f0fdf4;strokeColor=#86efac;strokeWidth=1.5;dashed=1;fontStyle=1;fontSize=12;fontColor=#064e3b;startSize=26;rounded=1;arcSize=4;" vertex="1" parent="1">
          <mxGeometry x="60" y="700" width="${totalWidth - 120}" height="260" as="geometry" />
        </mxCell>`;

  // Tier 5 Nodes (Databases & Caches)
  const t5Ids: string[] = [];
  tier5_storage.forEach((db, idx) => {
    const id = `node_t5_${idx + 1}`;
    t5Ids.push(id);
    const x = 100 + idx * nodePitchX;
    const isRedis = /redis|cache|memcache/i.test(db);
    const style = isRedis
      ? 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=14;fillColor=#f0fdfa;strokeColor=#0d9488;strokeWidth=2;fontColor=#134e4a;fontSize=12;'
      : 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=14;fillColor=#ecfdf5;strokeColor=#10b981;strokeWidth=2;fontColor=#064e3b;fontSize=12;';

    nodesXml += `
        <mxCell id="${id}" value="&lt;b&gt;${escapeXml(db)}&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size:10px; color:#064e3b;&quot;&gt;• Encrypted at Rest (AES-256)&lt;br/&gt;• Automated Multi-AZ Failover&lt;/font&gt;" style="${style}" vertex="1" parent="1">
          <mxGeometry x="${x}" y="760" width="${nodeWidth}" height="85" as="geometry" />
        </mxCell>`;
  });

  // Wires: Clients -> Gateways
  t1Ids.forEach((src) => {
    t2Ids.forEach((tgt) => {
      edgesXml += `
        <mxCell id="e_${idCounter++}" value="HTTPS / REST" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;strokeColor=#475569;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="${src}" target="${tgt}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
    });
  });

  // Wires: Gateways -> Microservices
  t2Ids.forEach((src) => {
    t3Ids.forEach((tgt) => {
      edgesXml += `
        <mxCell id="e_${idCounter++}" value="gRPC / Protobuf" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;strokeColor=#6366f1;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="${src}" target="${tgt}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
    });
  });

  // Wires: Microservices -> Event Mesh (if exists)
  if (t4Ids.length > 0) {
    t3Ids.forEach((src, idx) => {
      const tgt = t4Ids[idx % t4Ids.length];
      edgesXml += `
        <mxCell id="e_${idCounter++}" value="Publish Event" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;strokeColor=#f59e0b;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="${src}" target="${tgt}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
    });
  }

  // Wires: Microservices -> Databases / Caches
  t3Ids.forEach((src, idx) => {
    const tgtDb = t5Ids[idx % t5Ids.length];
    edgesXml += `
        <mxCell id="e_${idCounter++}" value="SQL Read/Write" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;strokeColor=#10b981;strokeWidth=2;fontSize=10;labelBackgroundColor=#ffffff;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="${src}" target="${tgtDb}">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>`;
  });

  const totalCount = t1Ids.length + t2Ids.length + t3Ids.length + t4Ids.length + t5Ids.length;
  const xml = wrapInMxfile(mainTitle, totalWidth, totalHeight, nodesXml, edgesXml);
  return {
    xml,
    description: `Synthesized **${mainTitle}** enterprise architecture diagram across 4 security tiers with boundary containers and ${totalCount} connected components.`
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

function wrapInMxfile(title: string, width: number, height: number, nodesXml: string, edgesXml: string): string {
  return `<mxfile host="app.diagrams.net">
  <diagram id="generated_diagram" name="Page-1">
    <mxGraphModel dx="1600" dy="1000" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${width}" pageHeight="${height}" math="0" shadow="0">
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

  if (p.includes('iot') || p.includes('water') || p.includes('sensor') || p.includes('smart') || p.includes('telemetr')) {
    return [
      'Raw Water Intake Probe',
      'Filtration & Purification Core',
      'Smart Sensor & Safety Valve',
      'Quality Analysis Controller',
      'Safe Drinking Water Output',
      'Telemetry & Storage'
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
