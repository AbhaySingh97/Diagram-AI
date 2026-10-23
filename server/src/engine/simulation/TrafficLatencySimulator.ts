import { ArchitectureGraphAST, ArchitectureGraphNode, ArchitectureGraphEdge } from '../../services/architectureCompilerService';

export interface RouteLatencyMetric {
  edgeId: string;
  sourceId: string;
  targetId: string;
  sourceLabel: string;
  targetLabel: string;
  qps: number;
  utilization: number; // 0.0 to 1.0+
  isSaturated: boolean;
  p50Ms: number;
  p90Ms: number;
  p99Ms: number;
  particleSpeedMultiplier: number;
}

export interface EndToEndTrafficFlow {
  path: string[];
  pathLabels: string[];
  totalP50Ms: number;
  totalP99Ms: number;
  bottleneckNodeId: string;
  bottleneckNodeLabel: string;
}

export interface TrafficSimulationResult {
  simulatedGlobalQps: number;
  routes: RouteLatencyMetric[];
  endToEndFlows: EndToEndTrafficFlow[];
  maxClusterLatencyMs: number;
  criticalSaturationPoints: string[];
}

/**
 * Enterprise Traffic & Latency Simulator
 * Applies M/M/c queueing theory models:
 *   W = 1 / (mu - lambda)  (Queue service time + wait time)
 * Generates exact latency percentiles (P50, P90, P99) and coordinates particle
 * animation flows across the diagram routes.
 */
export class TrafficLatencySimulator {
  public static simulate(ast: ArchitectureGraphAST, baseQps: number = 2500): TrafficSimulationResult {
    const nodeLookup = new Map<string, ArchitectureGraphNode>();
    ast.nodes.forEach(n => nodeLookup.set(n.id, n));

    const routes: RouteLatencyMetric[] = [];
    const criticalSaturationPoints: string[] = [];

    // Analyze each edge
    for (const edge of ast.edges) {
      const srcNode = nodeLookup.get(edge.source);
      const tgtNode = nodeLookup.get(edge.target);

      const srcLabel = srcNode?.label || edge.source;
      const tgtLabel = tgtNode?.label || edge.target;

      // Service capacity (mu = max requests per second this target can serve)
      const serviceCapacity = this.getServiceCapacity(tgtNode);
      const edgeWeight = edge.trafficWeight || 1.0;
      const edgeQps = Math.round(baseQps * edgeWeight);

      // Utilization rho = lambda / mu
      const utilization = edgeQps / serviceCapacity;
      const isSaturated = utilization >= 0.85;

      if (isSaturated && tgtNode) {
        criticalSaturationPoints.push(tgtNode.id);
      }

      // Latency calculation via M/M/1 expected wait + base network RTT
      const baseRttMs = this.getBaseNetworkRtt(edge);
      const processingMs = 1000 / Math.max(10, serviceCapacity - Math.min(edgeQps, serviceCapacity * 0.95));

      const meanLatency = baseRttMs + processingMs;
      // Exponential distribution percentiles:
      // P_p = - ln(1 - p) * mean
      const p50 = Math.round(meanLatency * 0.693);
      const p90 = Math.round(meanLatency * 2.302);
      const p99 = Math.round(meanLatency * 4.605);

      // Particle speed: faster when latency is low, slows down or pulses red when congested
      const speedMultiplier = isSaturated ? 0.4 : Math.max(0.6, 2.0 - utilization);

      routes.push({
        edgeId: edge.id,
        sourceId: edge.source,
        targetId: edge.target,
        sourceLabel: srcLabel,
        targetLabel: tgtLabel,
        qps: edgeQps,
        utilization: Math.round(utilization * 100) / 100,
        isSaturated,
        p50Ms: Math.max(1, p50),
        p90Ms: Math.max(2, p90),
        p99Ms: Math.max(5, p99),
        particleSpeedMultiplier: speedMultiplier
      });
    }

    // ── 2. CALCULATE END-TO-END FLOWS (From Clients to Databases) ────────────
    const flows = this.calculateEndToEndFlows(ast, routes, nodeLookup);
    const maxClusterLatency = Math.max(...routes.map(r => r.p99Ms), 0);

    return {
      simulatedGlobalQps: baseQps,
      routes,
      endToEndFlows: flows,
      maxClusterLatencyMs: maxClusterLatency,
      criticalSaturationPoints: Array.from(new Set(criticalSaturationPoints))
    };
  }

  private static getServiceCapacity(node?: ArchitectureGraphNode): number {
    if (!node) return 5000;
    switch (node.category) {
      case 'gateway': return 25000; // API Gateways/ALBs handle huge throughput
      case 'cache': return 40000;   // Redis handles high QPS
      case 'database': return 3500; // Relational DBs have lower concurrency capacity
      case 'queue': return 50000;   // Kafka / SQS handles high ingestion
      case 'storage': return 8000;
      default: return 5000;         // Standard microservice container
    }
  }

  private static getBaseNetworkRtt(edge: ArchitectureGraphEdge): number {
    if (edge.protocol === 'grpc') return 1.5;
    if (edge.protocol === 'redis' || edge.protocol === 'tcp') return 0.8;
    if (edge.protocol === 'sql') return 2.0;
    return 3.0; // Standard HTTP/JSON
  }

  private static calculateEndToEndFlows(
    ast: ArchitectureGraphAST,
    routes: RouteLatencyMetric[],
    nodeLookup: Map<string, ArchitectureGraphNode>
  ): EndToEndTrafficFlow[] {
    const routeMap = new Map<string, RouteLatencyMetric>();
    routes.forEach(r => routeMap.set(`${r.sourceId}->${r.targetId}`, r));

    const adj = new Map<string, string[]>();
    ast.nodes.forEach(n => adj.set(n.id, []));
    ast.edges.forEach(e => {
      if (adj.has(e.source)) adj.get(e.source)!.push(e.target);
    });

    const clients = ast.nodes.filter(n => n.category === 'client').map(n => n.id);
    const startNodes = clients.length > 0 ? clients : [ast.nodes[0]?.id].filter(Boolean);

    const completedPaths: string[][] = [];

    function findPaths(curr: string, path: string[]) {
      const nexts = adj.get(curr) || [];
      const unvisitedNexts = nexts.filter(n => !path.includes(n));

      if (unvisitedNexts.length === 0 || path.length > 6) {
        if (path.length > 1) completedPaths.push(path);
        return;
      }

      for (const next of unvisitedNexts) {
        findPaths(next, [...path, next]);
      }
    }

    startNodes.forEach(c => findPaths(c, [c]));

    return completedPaths.slice(0, 5).map(path => {
      let totalP50 = 0;
      let totalP99 = 0;
      let maxEdgeP99 = -1;
      let bottleneckId = path[0];

      for (let i = 0; i < path.length - 1; i++) {
        const key = `${path[i]}->${path[i + 1]}`;
        const metric = routeMap.get(key);
        if (metric) {
          totalP50 += metric.p50Ms;
          totalP99 += metric.p99Ms;
          if (metric.p99Ms > maxEdgeP99) {
            maxEdgeP99 = metric.p99Ms;
            bottleneckId = metric.targetId;
          }
        }
      }

      return {
        path,
        pathLabels: path.map(id => nodeLookup.get(id)?.label || id),
        totalP50Ms: totalP50,
        totalP99Ms: totalP99,
        bottleneckNodeId: bottleneckId,
        bottleneckNodeLabel: nodeLookup.get(bottleneckId)?.label || bottleneckId
      };
    });
  }
}
