/**
 * diagramDiffService.ts
 * Two-Way Conversational Visual Editing & Semantic Diff Engine.
 * Analyzes mxGraph XML changes between manual canvas edits and LLM generations
 * to preserve user adjustments and provide precise conversational feedback.
 */

export interface DiagramNodeSummary {
  id: string;
  label: string;
  style: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

export interface DiagramEdgeSummary {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export interface DiagramDiffResult {
  hasChanges: boolean;
  addedNodes: DiagramNodeSummary[];
  modifiedNodes: { node: DiagramNodeSummary; changes: string[] }[];
  deletedNodeIds: string[];
  addedEdges: DiagramEdgeSummary[];
  deletedEdgeIds: string[];
  summaryText: string;
}

/**
 * Extracts nodes and edges cleanly from mxGraph XML without heavy DOM overhead.
 */
export function extractDiagramElements(xml: string): {
  nodes: Map<string, DiagramNodeSummary>;
  edges: Map<string, DiagramEdgeSummary>;
} {
  const nodes = new Map<string, DiagramNodeSummary>();
  const edges = new Map<string, DiagramEdgeSummary>();

  if (!xml || typeof xml !== 'string') return { nodes, edges };

  // Match all mxCell elements
  const cellRegex = /<mxCell\s+([^>]*?)(\/>|>([\s\S]*?)<\/mxCell>)/gi;
  let match: RegExpExecArray | null;

  while ((match = cellRegex.exec(xml)) !== null) {
    const attrsStr = match[1];
    const inner = match[3] || '';

    // Extract attributes
    const getAttr = (name: string) => {
      const m = attrsStr.match(new RegExp(`${name}="([^"]*)"`, 'i'));
      return m ? m[1] : '';
    };

    const id = getAttr('id');
    if (!id || id === '0' || id === '1' || id === 'title' || id === 'frame_title' || id === 'title_banner') {
      continue;
    }

    const isEdge = getAttr('edge') === '1' || Boolean(getAttr('source') && getAttr('target'));
    const isVertex = getAttr('vertex') === '1' || (!isEdge && getAttr('style'));

    const rawVal = getAttr('value') || '';
    // Strip HTML tags for clean label comparison
    const cleanLabel = rawVal.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    const style = getAttr('style') || '';

    if (isEdge) {
      edges.set(id, {
        id,
        source: getAttr('source'),
        target: getAttr('target'),
        label: cleanLabel
      });
    } else if (isVertex) {
      // Extract geometry if present
      const geoMatch = inner.match(/<mxGeometry\s+([^>]*?)\/>/i);
      let x: number | undefined;
      let y: number | undefined;
      let width: number | undefined;
      let height: number | undefined;

      if (geoMatch) {
        const geoAttrs = geoMatch[1];
        const getGeo = (gName: string) => {
          const gm = geoAttrs.match(new RegExp(`${gName}="([^"]*)"`, 'i'));
          return gm ? parseFloat(gm[1]) : undefined;
        };
        x = getGeo('x');
        y = getGeo('y');
        width = getGeo('width');
        height = getGeo('height');
      }

      nodes.set(id, {
        id,
        label: cleanLabel || `Node ${id}`,
        style,
        x,
        y,
        width,
        height
      });
    }
  }

  return { nodes, edges };
}

/**
 * Computes semantic diff between prior XML and current canvas XML.
 */
export function computeDiagramDiff(prevXml: string, currXml: string): DiagramDiffResult {
  const prev = extractDiagramElements(prevXml);
  const curr = extractDiagramElements(currXml);

  const addedNodes: DiagramNodeSummary[] = [];
  const modifiedNodes: { node: DiagramNodeSummary; changes: string[] }[] = [];
  const deletedNodeIds: string[] = [];

  // Check added & modified nodes
  curr.nodes.forEach((currNode, id) => {
    if (!prev.nodes.has(id)) {
      addedNodes.push(currNode);
    } else {
      const prevNode = prev.nodes.get(id)!;
      const changes: string[] = [];

      if (prevNode.label !== currNode.label) {
        changes.push(`renamed to "${currNode.label}"`);
      }

      // Check fill color or stroke color change
      const getFill = (st: string) => (st.match(/fillColor=([^;]+)/) || [])[1];
      const getStroke = (st: string) => (st.match(/strokeColor=([^;]+)/) || [])[1];

      if (getFill(prevNode.style) !== getFill(currNode.style)) {
        changes.push(`color changed to ${getFill(currNode.style) || 'default'}`);
      }
      if (getStroke(prevNode.style) !== getStroke(currNode.style)) {
        changes.push(`border changed`);
      }

      if (changes.length > 0) {
        modifiedNodes.push({ node: currNode, changes });
      }
    }
  });

  // Check deleted nodes
  prev.nodes.forEach((_, id) => {
    if (!curr.nodes.has(id)) {
      deletedNodeIds.push(id);
    }
  });

  // Check added edges
  const addedEdges: DiagramEdgeSummary[] = [];
  const deletedEdgeIds: string[] = [];

  curr.edges.forEach((currEdge, id) => {
    if (!prev.edges.has(id)) {
      addedEdges.push(currEdge);
    }
  });

  prev.edges.forEach((_, id) => {
    if (!curr.edges.has(id)) {
      deletedEdgeIds.push(id);
    }
  });

  const changeParts: string[] = [];
  if (addedNodes.length > 0) {
    changeParts.push(`added ${addedNodes.length} component${addedNodes.length > 1 ? 's' : ''} (${addedNodes.map((n) => `"${n.label}"`).slice(0, 3).join(', ')})`);
  }
  if (modifiedNodes.length > 0) {
    changeParts.push(`modified ${modifiedNodes.length} component${modifiedNodes.length > 1 ? 's' : ''}`);
  }
  if (deletedNodeIds.length > 0) {
    changeParts.push(`removed ${deletedNodeIds.length} element${deletedNodeIds.length > 1 ? 's' : ''}`);
  }
  if (addedEdges.length > 0) {
    changeParts.push(`connected ${addedEdges.length} new link${addedEdges.length > 1 ? 's' : ''}`);
  }

  const hasChanges = changeParts.length > 0;
  const summaryText = hasChanges
    ? `Canvas edits: User ${changeParts.join(', ')}.`
    : 'No visual changes detected.';

  return {
    hasChanges,
    addedNodes,
    modifiedNodes,
    deletedNodeIds,
    addedEdges,
    deletedEdgeIds,
    summaryText
  };
}

/**
 * Builds conversational context for surgical LLM prompts when editing an existing diagram.
 */
export function buildSurgicalEditPrompt(_currentXml: string, userInstruction: string, diffSummary?: string): string {
  const diffNotice = diffSummary && !diffSummary.includes('No visual changes')
    ? `\nRECENT USER MANUAL CANVAS CHANGES:\n${diffSummary}\n`
    : '';

  return `${userInstruction}

${diffNotice}
SURGICAL EDIT INSTRUCTIONS:
- You are updating an EXISTING Draw.io diagram.
- Preserve all existing node IDs and relative coordinates unless explicitly requested to move or delete.
- Output the full updated Draw.io XML with requested additions, styling changes, or new connections.`;
}
