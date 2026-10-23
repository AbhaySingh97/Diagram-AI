import { ArchitectureGraphAST, ArchitectureGraphNode, ArchitectureGraphEdge } from '../../services/architectureCompilerService';

export interface ChaosFailureScenario {
  failedNodeId: string;
  failedNodeLabel: string;
  isSinglePointOfFailure: boolean;
  cascadingImpactedNodes: string[];
  cascadingLossPercentage: number;
  severedTrafficEdges: string[];
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  mitigationRecommendation: string;
}

export interface ChaosSimulationResult {
  resilienceScore: number; // 0 to 100
  totalNodes: number;
  totalEdges: number;
  articulationPoints: string[];
  bridgeEdges: Array<{ source: string; target: string; edgeId: string }>;
  failureScenarios: ChaosFailureScenario[];
  recommendedTopologyChanges: string[];
}

/**
 * Enterprise Living Chaos Simulator
 * Uses graph percolation, Tarjan's bridge/cut-vertex detection, and dependency cascading analysis
 * to evaluate the resilience and blast radius of distributed architectures under failure conditions.
 */
export class LivingChaosSimulator {
  public static simulate(ast: ArchitectureGraphAST): ChaosSimulationResult {
    const nodeMap = new Map<string, ArchitectureGraphNode>();
    ast.nodes.forEach(n => nodeMap.set(n.id, n));

    const adj = new Map<string, string[]>();
    const directedAdj = new Map<string, string[]>();
    const edgeLookup = new Map<string, ArchitectureGraphEdge>();

    ast.nodes.forEach(n => {
      adj.set(n.id, []);
      directedAdj.set(n.id, []);
    });

    ast.edges.forEach(e => {
      edgeLookup.set(`${e.source}->${e.target}`, e);
      if (adj.has(e.source) && adj.has(e.target)) {
        adj.get(e.source)!.push(e.target);
        adj.get(e.target)!.push(e.source);
        directedAdj.get(e.source)!.push(e.target);
      }
    });

    // ── 1. TARJAN CUT-VERTICES (Articulation Points) ─────────────────────────
    const articulationPoints = this.findArticulationPoints(ast.nodes.map(n => n.id), adj);

    // ── 2. BRIDGE EDGES (Critical links) ────────────────────────────────────
    const bridgeEdges = this.findBridgeEdges(ast.nodes.map(n => n.id), adj, edgeLookup);

    // ── 3. SIMULATE CASCADING FAILURES FOR EACH NODE ─────────────────────────
    const failureScenarios: ChaosFailureScenario[] = [];

    for (const node of ast.nodes) {
      if (node.category === 'client') continue; // Clients failing does not cascade internal services

      const isSPOF = articulationPoints.includes(node.id);
      const impacted = this.calculateCascadingImpact(node.id, ast.nodes, directedAdj);
      const lossPct = Math.round((impacted.length / Math.max(1, ast.nodes.length - 1)) * 100);

      let severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
      if (isSPOF && lossPct >= 50) severity = 'CRITICAL';
      else if (isSPOF || lossPct >= 30) severity = 'HIGH';
      else if (lossPct >= 10) severity = 'MEDIUM';

      const severedEdges = ast.edges
        .filter(e => e.source === node.id || e.target === node.id)
        .map(e => e.id);

      const recommendation = this.generateMitigation(node, isSPOF, lossPct);

      failureScenarios.push({
        failedNodeId: node.id,
        failedNodeLabel: node.label || node.id,
        isSinglePointOfFailure: isSPOF,
        cascadingImpactedNodes: impacted,
        cascadingLossPercentage: lossPct,
        severedTrafficEdges: severedEdges,
        severity,
        mitigationRecommendation: recommendation
      });
    }

    // ── 4. RESILIENCE SCORE ──────────────────────────────────────────────────
    // Base 100, heavily penalized by SPOFs and critical failure scenarios
    let penalty = 0;
    failureScenarios.forEach(s => {
      if (s.severity === 'CRITICAL') penalty += 25;
      else if (s.severity === 'HIGH') penalty += 12;
      else if (s.severity === 'MEDIUM') penalty += 5;
    });

    const resilienceScore = Math.max(10, Math.min(100, 100 - penalty));

    // Recommendations
    const recommendedTopologyChanges: string[] = [];
    if (articulationPoints.length > 0) {
      recommendedTopologyChanges.push(`Deploy multi-instance clustering or redundant cross-routes for ${articulationPoints.length} SPOF node(s).`);
    }
    if (bridgeEdges.length > 0) {
      recommendedTopologyChanges.push(`Implement async decoupled message brokers (Kafka/SQS) along ${bridgeEdges.length} critical synchronous network bridges.`);
    }
    if (resilienceScore < 70) {
      recommendedTopologyChanges.push('Implement Circuit Breakers (Envoy/Resilience4j) with exponential backoff on all inter-service egress pathways.');
    }

    return {
      resilienceScore,
      totalNodes: ast.nodes.length,
      totalEdges: ast.edges.length,
      articulationPoints,
      bridgeEdges,
      failureScenarios,
      recommendedTopologyChanges
    };
  }

  private static findArticulationPoints(nodeIds: string[], adj: Map<string, string[]>): string[] {
    const visited = new Set<string>();
    const tin = new Map<string, number>();
    const low = new Map<string, number>();
    const cutVertices = new Set<string>();
    let timer = 0;

    function dfs(v: string, p: string = '') {
      visited.add(v);
      tin.set(v, timer);
      low.set(v, timer);
      timer++;
      let children = 0;

      for (const to of (adj.get(v) || [])) {
        if (to === p) continue;
        if (visited.has(to)) {
          low.set(v, Math.min(low.get(v)!, tin.get(to)!));
        } else {
          dfs(to, v);
          low.set(v, Math.min(low.get(v)!, low.get(to)!));
          if (low.get(to)! >= tin.get(v)! && p !== '') {
            cutVertices.add(v);
          }
          children++;
        }
      }

      if (p === '' && children > 1) {
        cutVertices.add(v);
      }
    }

    for (const id of nodeIds) {
      if (!visited.has(id)) {
        dfs(id);
      }
    }

    return Array.from(cutVertices);
  }

  private static findBridgeEdges(
    nodeIds: string[],
    adj: Map<string, string[]>,
    edgeLookup: Map<string, ArchitectureGraphEdge>
  ): Array<{ source: string; target: string; edgeId: string }> {
    const visited = new Set<string>();
    const tin = new Map<string, number>();
    const low = new Map<string, number>();
    const bridges: Array<{ source: string; target: string; edgeId: string }> = [];
    let timer = 0;

    function dfs(v: string, p: string = '') {
      visited.add(v);
      tin.set(v, timer);
      low.set(v, timer);
      timer++;

      for (const to of (adj.get(v) || [])) {
        if (to === p) continue;
        if (visited.has(to)) {
          low.set(v, Math.min(low.get(v)!, tin.get(to)!));
        } else {
          dfs(to, v);
          low.set(v, Math.min(low.get(v)!, low.get(to)!));
          if (low.get(to)! > tin.get(v)!) {
            const edge = edgeLookup.get(`${v}->${to}`) || edgeLookup.get(`${to}->${v}`);
            bridges.push({
              source: v,
              target: to,
              edgeId: edge?.id || `${v}-${to}`
            });
          }
        }
      }
    }

    for (const id of nodeIds) {
      if (!visited.has(id)) {
        dfs(id);
      }
    }

    return bridges;
  }

  private static calculateCascadingImpact(failedId: string, nodes: ArchitectureGraphNode[], directedAdj: Map<string, string[]>): string[] {
    const clients = nodes.filter(n => n.category === 'client').map(n => n.id);
    const startNodes = clients.length > 0 ? clients : [nodes[0]?.id].filter(Boolean);

    // BFS to find all nodes reachable without traversing through failedId
    const reachable = new Set<string>();
    const queue: string[] = [...startNodes];
    queue.forEach(id => reachable.add(id));

    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const next of (directedAdj.get(curr) || [])) {
        if (next === failedId) continue;
        if (!reachable.has(next)) {
          reachable.add(next);
          queue.push(next);
        }
      }
    }

    // Impacted nodes are those that were reachable originally but no longer reachable
    const impacted: string[] = [];
    nodes.forEach(n => {
      if (n.id !== failedId && !reachable.has(n.id) && n.category !== 'client') {
        impacted.push(n.id);
      }
    });

    return impacted;
  }

  private static generateMitigation(node: ArchitectureGraphNode, isSPOF: boolean, lossPct: number): string {
    const label = node.label || node.id;
    if (node.category === 'gateway') {
      return `Deploy an Active-Active Multi-AZ Load Balancer pair with AWS Route 53 / Cloudflare DNS failover for ${label}.`;
    }
    if (node.category === 'database') {
      return `Configure Multi-AZ Aurora Read Replicas with automatic sub-second leader election for ${label}.`;
    }
    if (node.category === 'cache') {
      return `Transition ${label} to Redis Sentinel / Cluster mode with multi-node shard replication.`;
    }
    if (isSPOF) {
      return `Scale ${label} horizontally behind an autoscaling group with health probes and minimum 2 replicas.`;
    }
    return `Add fallback caches and graceful degradation circuit breakers around ${label}.`;
  }
}
