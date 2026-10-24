import { parseXmlToSemanticGraph, type SemanticNode } from './layoutEngine';

export interface NodeDiff {
  id: string;
  label: string;
  tier?: string;
  type?: string;
  changeType: 'added' | 'removed' | 'modified' | 'unchanged';
  details?: string;
}

export interface EdgeDiff {
  id: string;
  source: string;
  target: string;
  label?: string;
  changeType: 'added' | 'removed' | 'modified' | 'unchanged';
}

export interface ArchitectureDiffReport {
  baselineNodeCount: number;
  proposedNodeCount: number;
  addedNodes: NodeDiff[];
  removedNodes: NodeDiff[];
  modifiedNodes: NodeDiff[];
  addedEdges: EdgeDiff[];
  removedEdges: EdgeDiff[];
  hasChanges: boolean;
  driftRiskScore: number; // 0 to 100
  riskSummary: string[];
}

function cleanLabel(raw?: string): string {
  return (raw || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * Computes topological and semantic architectural differences between baseline and proposed XML
 */
export function computeArchitectureDiff(baselineXml: string, proposedXml: string): ArchitectureDiffReport {
  if (!baselineXml || !proposedXml) {
    return {
      baselineNodeCount: 0,
      proposedNodeCount: 0,
      addedNodes: [],
      removedNodes: [],
      modifiedNodes: [],
      addedEdges: [],
      removedEdges: [],
      hasChanges: false,
      driftRiskScore: 0,
      riskSummary: ['No baseline or proposed XML provided for comparison.']
    };
  }

  const baseGraph = parseXmlToSemanticGraph(baselineXml);
  const propGraph = parseXmlToSemanticGraph(proposedXml);

  const baseNodesByLabel = new Map<string, SemanticNode>();
  baseGraph.nodes.forEach((n) => baseNodesByLabel.set(cleanLabel(n.label), n));

  const propNodesByLabel = new Map<string, SemanticNode>();
  propGraph.nodes.forEach((n) => propNodesByLabel.set(cleanLabel(n.label), n));

  const addedNodes: NodeDiff[] = [];
  const removedNodes: NodeDiff[] = [];
  const modifiedNodes: NodeDiff[] = [];

  // 1. Identify Added & Modified Nodes
  for (const [cleanName, pNode] of propNodesByLabel.entries()) {
    if (!baseNodesByLabel.has(cleanName)) {
      addedNodes.push({
        id: pNode.id,
        label: pNode.label,
        tier: pNode.tier,
        type: pNode.type,
        changeType: 'added',
        details: `New component provisioned in ${pNode.tier || 'Architecture'} tier (${pNode.type || 'generic'})`
      });
    } else {
      const bNode = baseNodesByLabel.get(cleanName)!;
      const tierChanged = bNode.tier !== pNode.tier;
      const typeChanged = bNode.type !== pNode.type;
      if (tierChanged || typeChanged) {
        modifiedNodes.push({
          id: pNode.id,
          label: pNode.label,
          tier: pNode.tier,
          type: pNode.type,
          changeType: 'modified',
          details: `Properties updated: ${tierChanged ? `Tier (${bNode.tier || 'None'} -> ${pNode.tier})` : ''} ${typeChanged ? `Type (${bNode.type || 'None'} -> ${pNode.type})` : ''}`
        });
      }
    }
  }

  // 2. Identify Removed Nodes
  for (const [cleanName, bNode] of baseNodesByLabel.entries()) {
    if (!propNodesByLabel.has(cleanName)) {
      removedNodes.push({
        id: bNode.id,
        label: bNode.label,
        tier: bNode.tier,
        type: bNode.type,
        changeType: 'removed',
        details: `Component decommissioned from ${bNode.tier || 'Architecture'} tier`
      });
    }
  }

  // 3. Identify Edge Changes (Routes & Dependencies)
  const getEdgeSource = (e: any) => String(e.source || e.from || '');
  const getEdgeTarget = (e: any) => String(e.target || e.to || '');

  const baseEdgeKeys = new Set(baseGraph.edges.map((e) => `${cleanLabel(getEdgeSource(e))}-->${cleanLabel(getEdgeTarget(e))}`));
  const propEdgeKeys = new Set(propGraph.edges.map((e) => `${cleanLabel(getEdgeSource(e))}-->${cleanLabel(getEdgeTarget(e))}`));

  const addedEdges: EdgeDiff[] = [];
  const removedEdges: EdgeDiff[] = [];

  propGraph.edges.forEach((e: any, idx: number) => {
    const src = getEdgeSource(e);
    const tgt = getEdgeTarget(e);
    const key = `${cleanLabel(src)}-->${cleanLabel(tgt)}`;
    if (!baseEdgeKeys.has(key)) {
      addedEdges.push({
        id: e.id || `prop-edge-${idx}`,
        source: src,
        target: tgt,
        label: e.label,
        changeType: 'added'
      });
    }
  });

  baseGraph.edges.forEach((e: any, idx: number) => {
    const src = getEdgeSource(e);
    const tgt = getEdgeTarget(e);
    const key = `${cleanLabel(src)}-->${cleanLabel(tgt)}`;
    if (!propEdgeKeys.has(key)) {
      removedEdges.push({
        id: e.id || `base-edge-${idx}`,
        source: src,
        target: tgt,
        label: e.label,
        changeType: 'removed'
      });
    }
  });

  const hasChanges = addedNodes.length > 0 || removedNodes.length > 0 || modifiedNodes.length > 0 || addedEdges.length > 0 || removedEdges.length > 0;

  // 4. Calculate Drift Risk Score & Security Summaries
  let driftRiskScore = 0;
  const riskSummary: string[] = [];

  if (removedNodes.some((n) => cleanLabel(n.label).includes('database') || cleanLabel(n.label).includes('rds') || cleanLabel(n.label).includes('postgres') || cleanLabel(n.label).includes('sql'))) {
    driftRiskScore += 35;
    riskSummary.push('⚠️ Critical Data Store Decommissioning: Direct persistent database component removed.');
  }

  if (removedNodes.some((n) => cleanLabel(n.label).includes('waf') || cleanLabel(n.label).includes('auth') || cleanLabel(n.label).includes('shield') || cleanLabel(n.label).includes('gateway'))) {
    driftRiskScore += 30;
    riskSummary.push('🛡️ Security Perimeter Alteration: Authentication or Gateway component removed.');
  }

  if (addedNodes.length > 3) {
    driftRiskScore += 15;
    riskSummary.push(`📈 Topology Expansion: ${addedNodes.length} new services added into architecture graph.`);
  }

  if (addedEdges.length > 5) {
    driftRiskScore += 10;
    riskSummary.push(`🔗 Coupling Density: ${addedEdges.length} new communication channels introduced.`);
  }

  if (riskSummary.length === 0) {
    riskSummary.push('✅ Low Risk Architecture Evolution: Non-disruptive component adjustments.');
  }

  driftRiskScore = Math.min(100, Math.max(5, driftRiskScore));

  return {
    baselineNodeCount: baseGraph.nodes.length,
    proposedNodeCount: propGraph.nodes.length,
    addedNodes,
    removedNodes,
    modifiedNodes,
    addedEdges,
    removedEdges,
    hasChanges,
    driftRiskScore,
    riskSummary
  };
}
