import { ArchitectureGraphAST, ArchitectureGraphNode, ArchitectureGraphEdge } from '../../services/architectureCompilerService';

export interface NodeDiff {
  nodeId: string;
  label: string;
  category: string;
  changeType: 'ADDED' | 'REMOVED' | 'MODIFIED';
  details?: string[];
}

export interface RouteDiff {
  routeId: string;
  sourceLabel: string;
  targetLabel: string;
  protocol?: string;
  changeType: 'ADDED' | 'REMOVED' | 'SECURITY_DEGRADED';
}

export interface BoundaryBreach {
  nodeId: string;
  nodeLabel: string;
  originalBoundary?: string;
  currentBoundary?: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  description: string;
}

export interface ComprehensiveDriftReport {
  hasDrift: boolean;
  totalChanges: number;
  nodeDiffs: NodeDiff[];
  routeDiffs: RouteDiff[];
  boundaryBreaches: BoundaryBreach[];
  riskRating: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  markdownPrComment: string;
}

/**
 * Enterprise Architecture Drift & Invariant Checking Engine
 * Evaluates architectural diffs between Git commits, monorepo branches, and visual canvas snapshots.
 */
export class ArchitectureDriftEngine {
  public static compare(
    baseline: ArchitectureGraphAST,
    current: ArchitectureGraphAST
  ): ComprehensiveDriftReport {
    const baseNodeMap = new Map<string, ArchitectureGraphNode>(baseline.nodes.map(n => [n.id, n]));
    const currNodeMap = new Map<string, ArchitectureGraphNode>(current.nodes.map(n => [n.id, n]));

    const nodeDiffs: NodeDiff[] = [];
    const routeDiffs: RouteDiff[] = [];
    const boundaryBreaches: BoundaryBreach[] = [];

    // 1. Node Additions & Modifications
    for (const [id, currNode] of currNodeMap) {
      if (!baseNodeMap.has(id)) {
        nodeDiffs.push({
          nodeId: id,
          label: currNode.label,
          category: currNode.category,
          changeType: 'ADDED',
          details: [`New ${currNode.category} component introduced`]
        });
      } else {
        const baseNode = baseNodeMap.get(id)!;
        const details: string[] = [];

        if (baseNode.category !== currNode.category) {
          details.push(`Category changed from '${baseNode.category}' to '${currNode.category}'`);
        }
        if (baseNode.technology !== currNode.technology && currNode.technology) {
          details.push(`Tech changed from '${baseNode.technology}' to '${currNode.technology}'`);
        }
        if (baseNode.parentBoundary !== currNode.parentBoundary) {
          details.push(`Boundary moved from '${baseNode.parentBoundary || 'Root'}' to '${currNode.parentBoundary || 'Root'}'`);

          // Check if database was moved out of private boundary
          if (currNode.category === 'database' && !currNode.parentBoundary) {
            boundaryBreaches.push({
              nodeId: id,
              nodeLabel: currNode.label,
              originalBoundary: baseNode.parentBoundary,
              currentBoundary: 'Public Root',
              severity: 'CRITICAL',
              description: `Database '${currNode.label}' was moved outside private subnet into public namespace.`
            });
          }
        }

        if (details.length > 0) {
          nodeDiffs.push({
            nodeId: id,
            label: currNode.label,
            category: currNode.category,
            changeType: 'MODIFIED',
            details
          });
        }
      }
    }

    // 2. Node Removals
    for (const [id, baseNode] of baseNodeMap) {
      if (!currNodeMap.has(id)) {
        nodeDiffs.push({
          nodeId: id,
          label: baseNode.label,
          category: baseNode.category,
          changeType: 'REMOVED',
          details: [`Component decommissioned`]
        });
      }
    }

    // 3. Route Additions & Removals
    const baseEdgeKeys = new Map<string, ArchitectureGraphEdge>();
    baseline.edges.forEach(e => baseEdgeKeys.set(`${e.source}-->${e.target}`, e));

    const currEdgeKeys = new Map<string, ArchitectureGraphEdge>();
    current.edges.forEach(e => currEdgeKeys.set(`${e.source}-->${e.target}`, e));

    for (const [key, currEdge] of currEdgeKeys) {
      const srcNode = currNodeMap.get(currEdge.source);
      const tgtNode = currNodeMap.get(currEdge.target);
      const srcLabel = srcNode?.label || currEdge.source;
      const tgtLabel = tgtNode?.label || currEdge.target;

      if (!baseEdgeKeys.has(key)) {
        // New route
        let changeType: RouteDiff['changeType'] = 'ADDED';

        // Check if unencrypted route crosses boundary
        if (!currEdge.isEncrypted && srcNode?.category === 'client') {
          changeType = 'SECURITY_DEGRADED';
        }

        routeDiffs.push({
          routeId: currEdge.id,
          sourceLabel: srcLabel,
          targetLabel: tgtLabel,
          protocol: currEdge.protocol,
          changeType
        });
      }
    }

    for (const [key, baseEdge] of baseEdgeKeys) {
      if (!currEdgeKeys.has(key)) {
        const srcLabel = baseNodeMap.get(baseEdge.source)?.label || baseEdge.source;
        const tgtLabel = baseNodeMap.get(baseEdge.target)?.label || baseEdge.target;

        routeDiffs.push({
          routeId: baseEdge.id,
          sourceLabel: srcLabel,
          targetLabel: tgtLabel,
          protocol: baseEdge.protocol,
          changeType: 'REMOVED'
        });
      }
    }

    // 4. Overall Risk Rating Calculation
    const totalChanges = nodeDiffs.length + routeDiffs.length + boundaryBreaches.length;
    let riskRating: ComprehensiveDriftReport['riskRating'] = 'LOW';

    if (boundaryBreaches.some(b => b.severity === 'CRITICAL')) {
      riskRating = 'CRITICAL';
    } else if (routeDiffs.some(r => r.changeType === 'SECURITY_DEGRADED') || nodeDiffs.length >= 5) {
      riskRating = 'HIGH';
    } else if (totalChanges >= 3) {
      riskRating = 'MEDIUM';
    }

    const hasDrift = totalChanges > 0;
    const markdownPrComment = this.generatePrComment(hasDrift, riskRating, nodeDiffs, routeDiffs, boundaryBreaches);

    return {
      hasDrift,
      totalChanges,
      nodeDiffs,
      routeDiffs,
      boundaryBreaches,
      riskRating,
      markdownPrComment
    };
  }

  private static generatePrComment(
    hasDrift: boolean,
    risk: string,
    nodes: NodeDiff[],
    routes: RouteDiff[],
    breaches: BoundaryBreach[]
  ): string {
    if (!hasDrift) {
      return '### 🛡️ Diagram AI Architecture Drift Check: Passed\n✅ **Zero architecture drift detected.** Diagram canvas matches code topology exactly.';
    }

    const badge = risk === 'CRITICAL' ? '🔴 CRITICAL RISK' : risk === 'HIGH' ? '🟠 HIGH RISK' : '🟡 MODERATE DRIFT';

    const lines: string[] = [
      `### 🔍 Diagram AI Architecture Invariant Review (${badge})`,
      `This Pull Request introduces **${nodes.length} component changes** and **${routes.length} route modifications**.`,
      ''
    ];

    if (breaches.length > 0) {
      lines.push('#### 🚨 Security & Trust Boundary Violations');
      breaches.forEach(b => {
        lines.push(`- **[${b.severity}] ${b.nodeLabel}**: ${b.description}`);
      });
      lines.push('');
    }

    if (nodes.length > 0) {
      lines.push('#### 📦 Component Modifications');
      nodes.forEach(n => {
        const icon = n.changeType === 'ADDED' ? '➕' : n.changeType === 'REMOVED' ? '➖' : '🔄';
        lines.push(`- ${icon} **${n.label}** (\`${n.category}\`): ${n.details?.join(', ') || n.changeType}`);
      });
      lines.push('');
    }

    if (routes.length > 0) {
      lines.push('#### 🔗 Network & Communication Routes');
      routes.forEach(r => {
        const icon = r.changeType === 'ADDED' ? '🟢' : r.changeType === 'REMOVED' ? '🔴' : '⚠️';
        lines.push(`- ${icon} \`${r.sourceLabel}\` ➔ \`${r.targetLabel}\` (${r.protocol || 'TCP'}) [${r.changeType}]`);
      });
      lines.push('');
    }

    return lines.join('\n');
  }
}
