import { ArchitectureGraphAST, ArchitectureGraphNode } from './architectureCompilerService';

export interface SpofBottleneck {
  nodeId: string;
  nodeLabel: string;
  category: string;
  isArticulationPoint: boolean;
  blastRadiusCount: number;
  blastRadiusPercentage: number;
  impactedNodes: string[];
  riskLevel: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  recommendation: string;
}

export interface CostItem {
  nodeId: string;
  name: string;
  category: string;
  estimatedSpec: string;
  monthlyCostUsd: number;
}

export interface SimulationReport {
  totalNodes: number;
  totalEdges: number;
  articulationPoints: string[];
  bridges: Array<{ source: string; target: string }>;
  bottlenecks: SpofBottleneck[];
  overallResilienceScore: number; // 0 - 100
  estimatedMonthlyCostUsd: number;
  costBreakdown: CostItem[];
  chaosScenarios: Array<{
    nodeFailureId: string;
    nodeName: string;
    isolatedComponentsCount: number;
    description: string;
  }>;
}

/**
 * Enterprise Living Architecture Simulator
 * Implements Tarjan's Cut-Vertex Algorithm, Blast Radius Modeling, and Cloud Cost Estimation
 */
export class SimulationService {
  public static analyzeArchitecture(ast: ArchitectureGraphAST): SimulationReport {
    const adj = new Map<string, string[]>();
    const nodeMap = new Map<string, ArchitectureGraphNode>();

    ast.nodes.forEach(n => {
      adj.set(n.id, []);
      nodeMap.set(n.id, n);
    });

    // Treat as undirected for connectivity/bridge graph traversal
    ast.edges.forEach(e => {
      adj.get(e.source)?.push(e.target);
      adj.get(e.target)?.push(e.source);
    });

    // 1. Tarjan's Articulation Points (Cut-Vertices) Detection
    const { cutVertices, bridges } = this.findCutVerticesAndBridges(ast.nodes.map(n => n.id), adj);

    // 2. Blast Radius & Chaos Simulation for Each Node
    const bottlenecks: SpofBottleneck[] = [];
    const chaosScenarios: Array<{
      nodeFailureId: string;
      nodeName: string;
      isolatedComponentsCount: number;
      description: string;
    }> = [];

    const totalNodesCount = ast.nodes.length || 1;

    ast.nodes.forEach(node => {
      const isCut = cutVertices.has(node.id);
      const impacted = this.computeDisconnectedNodesOnFailure(node.id, ast.nodes.map(n => n.id), adj);
      const blastCount = impacted.length;
      const blastPct = Math.round((blastCount / totalNodesCount) * 100);

      let riskLevel: SpofBottleneck['riskLevel'] = 'LOW';
      if (isCut && blastCount >= 3) riskLevel = 'CRITICAL';
      else if (isCut || blastCount >= 2) riskLevel = 'HIGH';
      else if (blastCount === 1) riskLevel = 'MEDIUM';

      let recommendation = 'Standard redundancy adequate.';
      if (riskLevel === 'CRITICAL') {
        recommendation = `CRITICAL SPOF: Failure of ${node.label} severs ${blastCount} downstream components. Introduce replica cluster, circuit breaker, and redundant fallback route.`;
      } else if (riskLevel === 'HIGH') {
        recommendation = `High blast radius (${blastPct}%). Add multi-AZ deployment or standby instance.`;
      }

      bottlenecks.push({
        nodeId: node.id,
        nodeLabel: node.label.replace('\n', ' '),
        category: node.category,
        isArticulationPoint: isCut,
        blastRadiusCount: blastCount,
        blastRadiusPercentage: blastPct,
        impactedNodes: impacted,
        riskLevel,
        recommendation
      });

      if (blastCount > 0) {
        chaosScenarios.push({
          nodeFailureId: node.id,
          nodeName: node.label.replace('\n', ' '),
          isolatedComponentsCount: blastCount,
          description: `If '${node.label.replace('\n', ' ')}' experiences an outage, ${blastCount} components (${impacted.join(', ')}) lose connectivity.`
        });
      }
    });

    // Resilience score (100 minus penalty for critical/high cut vertices)
    const criticalCount = bottlenecks.filter(b => b.riskLevel === 'CRITICAL').length;
    const highCount = bottlenecks.filter(b => b.riskLevel === 'HIGH').length;
    const overallResilienceScore = Math.max(10, 100 - (criticalCount * 25 + highCount * 12));

    // 3. Real-Time Cloud Cost Estimation
    const costBreakdown: CostItem[] = ast.nodes.map(node => {
      return this.estimateNodeCost(node);
    });

    const estimatedMonthlyCostUsd = costBreakdown.reduce((sum, item) => sum + item.monthlyCostUsd, 0);

    return {
      totalNodes: ast.nodes.length,
      totalEdges: ast.edges.length,
      articulationPoints: Array.from(cutVertices),
      bridges,
      bottlenecks: bottlenecks.sort((a, b) => b.blastRadiusCount - a.blastRadiusCount),
      overallResilienceScore,
      estimatedMonthlyCostUsd,
      costBreakdown,
      chaosScenarios
    };
  }

  /**
   * Tarjan's Articulation Points and Bridges in O(V + E)
   */
  private static findCutVerticesAndBridges(
    nodeIds: string[],
    adj: Map<string, string[]>
  ): { cutVertices: Set<string>; bridges: Array<{ source: string; target: string }> } {
    let timer = 0;
    const visited = new Set<string>();
    const tin = new Map<string, number>();
    const low = new Map<string, number>();
    const cutVertices = new Set<string>();
    const bridges: Array<{ source: string; target: string }> = [];

    const dfs = (u: string, p: string | null = null) => {
      visited.add(u);
      tin.set(u, timer);
      low.set(u, timer);
      timer++;
      let children = 0;

      const neighbors = adj.get(u) || [];
      for (const to of neighbors) {
        if (to === p) continue;
        if (visited.has(to)) {
          low.set(u, Math.min(low.get(u)!, tin.get(to)!));
        } else {
          dfs(to, u);
          low.set(u, Math.min(low.get(u)!, low.get(to)!));
          if (low.get(to)! >= tin.get(u)! && p !== null) {
            cutVertices.add(u);
          }
          if (low.get(to)! > tin.get(u)!) {
            bridges.push({ source: u, target: to });
          }
          children++;
        }
      }
      if (p === null && children > 1) {
        cutVertices.add(u);
      }
    };

    for (const node of nodeIds) {
      if (!visited.has(node)) {
        dfs(node);
      }
    }

    return { cutVertices, bridges };
  }

  /**
   * Computes which nodes get disconnected if target node is removed
   */
  private static computeDisconnectedNodesOnFailure(
    failedNodeId: string,
    allNodes: string[],
    adj: Map<string, string[]>
  ): string[] {
    const visited = new Set<string>();
    visited.add(failedNodeId);

    // Pick a starting node other than failedNodeId
    const startNode = allNodes.find(n => n !== failedNodeId);
    if (!startNode) return [];

    const queue: string[] = [startNode];
    visited.add(startNode);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const neighbors = adj.get(curr) || [];
      for (const nxt of neighbors) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }

    // Any node not visited (excluding the failed node) has been isolated
    return allNodes.filter(id => id !== failedNodeId && !visited.has(id));
  }

  /**
   * Cloud Cost Estimation Engine based on industry cloud pricing
   */
  private static estimateNodeCost(node: ArchitectureGraphNode): CostItem {
    let monthlyCostUsd = 25;
    let estimatedSpec = 'General t3.small / container instance';

    switch (node.category) {
      case 'database':
        monthlyCostUsd = 145;
        estimatedSpec = 'AWS RDS db.m6g.large (PostgreSQL Multi-AZ, 100GB gp3)';
        break;
      case 'cache':
        monthlyCostUsd = 68;
        estimatedSpec = 'AWS ElastiCache Redis cache.m6g.large (High Availability)';
        break;
      case 'gateway':
        monthlyCostUsd = 35;
        estimatedSpec = 'AWS Application Load Balancer + 15 LCU ingress';
        break;
      case 'queue':
        monthlyCostUsd = 40;
        estimatedSpec = 'Managed Kafka / SQS standard tier with 10M requests';
        break;
      case 'storage':
        monthlyCostUsd = 23;
        estimatedSpec = 'AWS S3 Standard 1TB + standard API calls';
        break;
      case 'security':
        monthlyCostUsd = 30;
        estimatedSpec = 'AWS WAF WebACL + Shield Standard rule evaluation';
        break;
      case 'service':
        monthlyCostUsd = 55;
        estimatedSpec = '2x ECS Fargate / K8s Pods (1 vCPU, 2GB RAM)';
        break;
      case 'client':
        monthlyCostUsd = 15;
        estimatedSpec = 'Cloudflare / CloudFront CDN edge distribution';
        break;
      default:
        monthlyCostUsd = 20;
        estimatedSpec = 'Standard container workload';
        break;
    }

    return {
      nodeId: node.id,
      name: node.label.replace('\n', ' '),
      category: node.category,
      estimatedSpec,
      monthlyCostUsd
    };
  }
}
