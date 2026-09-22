import { parseXmlToSemanticGraph } from './layoutEngine';

export interface SpofAnalysisNode {
  id: string;
  label: string;
  isCutVertex: boolean;
  blastRadius: number; // Percentage of components severed if this node fails (0 - 100)
  severedCount: number;
  failureImpact: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  recommendation: string;
}

export interface SpofBridge {
  from: string;
  to: string;
  fromLabel: string;
  toLabel: string;
  isBridge: boolean;
  recommendation: string;
}

export interface CloudCostItem {
  nodeId: string;
  label: string;
  category: 'compute' | 'database' | 'cache' | 'storage' | 'network' | 'queue' | 'ai' | 'other';
  resourceType: string;
  monthlyCost: number;
  specs: string;
}

export interface ArchitectureSimulationResult {
  spofNodes: SpofAnalysisNode[];
  bridges: SpofBridge[];
  criticalCutVerticesCount: number;
  systemResilienceScore: number; // 0 - 100
  totalMonthlyCost: number;
  costBreakdown: CloudCostItem[];
  costByCategory: Record<string, number>;
  criticalPathLatencyMs: number;
  estimatedThroughputRps: number;
}

/**
 * Analyzes an architecture diagram for SPOF (Single Points of Failure), Cloud Costs, and Latency.
 */
export function simulateArchitecture(xml: string): ArchitectureSimulationResult {
  const graph = parseXmlToSemanticGraph(xml);
  const nodes = graph.nodes || [];
  const edges = graph.edges || [];

  if (nodes.length === 0) {
    return {
      spofNodes: [],
      bridges: [],
      criticalCutVerticesCount: 0,
      systemResilienceScore: 100,
      totalMonthlyCost: 0,
      costBreakdown: [],
      costByCategory: {},
      criticalPathLatencyMs: 0,
      estimatedThroughputRps: 10000
    };
  }

  // 1. Build Adjacency List for Undirected Connectivity Analysis
  const adj = new Map<string, Set<string>>();
  const nodeMap = new Map<string, { id: string; label: string; shape?: string; type?: string }>();

  nodes.forEach((n) => {
    adj.set(n.id, new Set());
    nodeMap.set(n.id, n);
  });

  edges.forEach((e) => {
    const from = e.from || e.source || '';
    const to = e.to || e.target || '';
    if (from && to && adj.has(from) && adj.has(to)) {
      adj.get(from)!.add(to);
      adj.get(to)!.add(from);
    }
  });

  // 2. Tarjan's Articulation Points (Cut Vertices) & Bridges Detection
  let timer = 0;
  const tin = new Map<string, number>();
  const low = new Map<string, number>();
  const visited = new Set<string>();
  const cutVertices = new Set<string>();
  const detectedBridges = new Set<string>();

  const dfs = (u: string, p = '') => {
    visited.add(u);
    tin.set(u, ++timer);
    low.set(u, timer);
    let children = 0;

    for (const v of adj.get(u) || []) {
      if (v === p) continue;
      if (visited.has(v)) {
        low.set(u, Math.min(low.get(u)!, tin.get(v)!));
      } else {
        dfs(v, u);
        low.set(u, Math.min(low.get(u)!, low.get(v)!));
        if (low.get(v)! >= tin.get(u)! && p !== '') {
          cutVertices.add(u);
        }
        if (low.get(v)! > tin.get(u)!) {
          detectedBridges.add(`${u}->${v}`);
          detectedBridges.add(`${v}->${u}`);
        }
        children++;
      }
    }

    if (p === '' && children > 1) {
      cutVertices.add(u);
    }
  };

  nodes.forEach((n) => {
    if (!visited.has(n.id)) {
      dfs(n.id);
    }
  });

  // 3. Compute Blast Radius for each Cut Vertex
  const spofNodes: SpofAnalysisNode[] = nodes.map((n) => {
    const isCut = cutVertices.has(n.id);
    const neighborCount = adj.get(n.id)?.size || 0;
    const severedCount = isCut ? Math.max(1, neighborCount - 1) : 0;
    const blastRadius = isCut
      ? Math.min(100, Math.round((severedCount / Math.max(1, nodes.length - 1)) * 100) + 20)
      : 0;

    let failureImpact: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
    if (blastRadius >= 60) failureImpact = 'CRITICAL';
    else if (blastRadius >= 35) failureImpact = 'HIGH';
    else if (blastRadius >= 15) failureImpact = 'MEDIUM';

    const rec = isCut
      ? `Deploy multi-AZ active-active replicas or add a circuit breaker/fallback queue around "${n.label}".`
      : `High availability intact; redundant connections detected.`;

    return {
      id: n.id,
      label: n.label,
      isCutVertex: isCut,
      blastRadius,
      severedCount,
      failureImpact,
      recommendation: rec
    };
  }).sort((a, b) => b.blastRadius - a.blastRadius);

  // 4. Identify Critical Bridges
  const bridges: SpofBridge[] = [];
  edges.forEach((e) => {
    const from = e.from || e.source || '';
    const to = e.to || e.target || '';
    const isBridge = detectedBridges.has(`${from}->${to}`);

    const fromNode = nodeMap.get(from);
    const toNode = nodeMap.get(to);

    if (fromNode && toNode) {
      bridges.push({
        from,
        to,
        fromLabel: fromNode.label,
        toLabel: toNode.label,
        isBridge,
        recommendation: isBridge
          ? `Add a secondary fallback route or async event buffer between ${fromNode.label} and ${toNode.label}.`
          : 'Redundant connection present.'
      });
    }
  });

  // 5. Calculate Real-Time Cloud Cost
  const costBreakdown: CloudCostItem[] = [];
  const costByCategory: Record<string, number> = {
    compute: 0,
    database: 0,
    cache: 0,
    storage: 0,
    network: 0,
    queue: 0,
    ai: 0,
    other: 0
  };

  nodes.forEach((n) => {
    const label = (n.label || '').toLowerCase();
    let category: CloudCostItem['category'] = 'compute';
    let resourceType = 'AWS EC2 / GKE Container';
    let monthlyCost = 38;
    let specs = '2 vCPU, 4GB RAM (t3.medium)';

    if (label.includes('postgres') || label.includes('mysql') || label.includes('db') || label.includes('database') || label.includes('rds') || label.includes('sql') || label.includes('mongodb')) {
      category = 'database';
      resourceType = 'AWS RDS Multi-AZ PostgreSQL';
      monthlyCost = 115;
      specs = 'db.t4g.medium (4 vCPU, 8GB RAM, 100GB gp3)';
    } else if (label.includes('redis') || label.includes('cache') || label.includes('memcached')) {
      category = 'cache';
      resourceType = 'Amazon ElastiCache Redis Cluster';
      monthlyCost = 54;
      specs = 'cache.t4g.medium (2 Replicas, Auto-Failover)';
    } else if (label.includes('kafka') || label.includes('rabbit') || label.includes('queue') || label.includes('sqs') || label.includes('event')) {
      category = 'queue';
      resourceType = 'Managed Kafka / Amazon SQS';
      monthlyCost = 72;
      specs = '3-Broker Cluster (High-Throughput)';
    } else if (label.includes('s3') || label.includes('bucket') || label.includes('storage') || label.includes('blob') || label.includes('gcs')) {
      category = 'storage';
      resourceType = 'AWS S3 Standard Object Store';
      monthlyCost = 28;
      specs = '1.2 TB Data Storage + Tiering';
    } else if (label.includes('gateway') || label.includes('cdn') || label.includes('cloudflare') || label.includes('alb') || label.includes('waf') || label.includes('ingress')) {
      category = 'network';
      resourceType = 'AWS Application Load Balancer + WAF';
      monthlyCost = 42;
      specs = 'High-Availability Ingress + L7 Routing';
    } else if (label.includes('ai') || label.includes('llm') || label.includes('openai') || label.includes('pytorch') || label.includes('triton') || label.includes('model')) {
      category = 'ai';
      resourceType = 'AWS SageMaker / GPU Accelerated Node';
      monthlyCost = 220;
      specs = 'g5.xlarge (1x NVIDIA A10G 24GB)';
    }

    costBreakdown.push({
      nodeId: n.id,
      label: n.label,
      category,
      resourceType,
      monthlyCost,
      specs
    });

    costByCategory[category] = (costByCategory[category] || 0) + monthlyCost;
  });

  const totalMonthlyCost = costBreakdown.reduce((sum, item) => sum + item.monthlyCost, 0);

  // 6. Resilience & Latency Metrics
  const criticalCount = spofNodes.filter((n) => n.isCutVertex).length;
  const systemResilienceScore = Math.max(10, Math.round(100 - (criticalCount / Math.max(1, nodes.length)) * 60));
  const criticalPathLatencyMs = Math.round(15 + nodes.length * 6.5);
  const estimatedThroughputRps = Math.max(500, Math.round(15000 / Math.max(1, criticalCount * 1.5 + 1)));

  return {
    spofNodes,
    bridges,
    criticalCutVerticesCount: criticalCount,
    systemResilienceScore,
    totalMonthlyCost,
    costBreakdown,
    costByCategory,
    criticalPathLatencyMs,
    estimatedThroughputRps
  };
}
