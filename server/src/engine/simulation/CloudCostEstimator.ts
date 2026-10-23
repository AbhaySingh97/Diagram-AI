import { ArchitectureGraphAST, ArchitectureGraphNode } from '../../services/architectureCompilerService';

export interface ItemizedCostLine {
  nodeId: string;
  nodeLabel: string;
  category: string;
  provider: 'aws' | 'gcp' | 'azure';
  resourceType: string;
  tier: string;
  monthlyCostUsd: number;
  breakdown: string;
}

export interface CloudCostEstimationResult {
  totalMonthlyCostUsd: number;
  annualProjectedCostUsd: number;
  primaryProvider: 'aws' | 'gcp' | 'azure';
  itemizedCosts: ItemizedCostLine[];
  costByCategory: Record<string, number>;
  optimizations: string[];
}

/**
 * Enterprise Cloud Cost Estimator
 * Models real-world enterprise cloud expenditure across AWS, GCP, and Azure:
 * - Compute (Fargate / EC2 / GKE nodes)
 * - Databases (Multi-AZ RDS Aurora, Cloud SQL, DynamoDB)
 * - Caches (ElastiCache Redis / MemoryStore)
 * - Gateways & Load Balancers (ALB, API Gateway, Cloud NAT)
 * - Bandwidth / Data Transfer Egress
 */
export class CloudCostEstimator {
  public static estimate(ast: ArchitectureGraphAST, defaultProvider: 'aws' | 'gcp' | 'azure' = 'aws'): CloudCostEstimationResult {
    const itemizedCosts: ItemizedCostLine[] = [];
    const costByCategory: Record<string, number> = {};

    let totalMonthly = 0;

    for (const node of ast.nodes) {
      if (node.category === 'client') continue;

      const provider = node.cloudProvider && node.cloudProvider !== 'generic' && node.cloudProvider !== 'kubernetes'
        ? (node.cloudProvider as 'aws' | 'gcp' | 'azure')
        : defaultProvider;

      const pricing = this.calculateNodeCost(node, provider);
      itemizedCosts.push(pricing);

      totalMonthly += pricing.monthlyCostUsd;
      costByCategory[node.category] = (costByCategory[node.category] || 0) + pricing.monthlyCostUsd;
    }

    // Add Network Egress and Inter-AZ Data Transfer estimation
    const edgeCount = ast.edges.length;
    const estimatedEgressGb = edgeCount * 500; // estimated 500GB egress per connected route
    const egressCost = Math.round(estimatedEgressGb * 0.09); // $0.09/GB internet egress
    if (egressCost > 0) {
      itemizedCosts.push({
        nodeId: 'network-egress',
        nodeLabel: 'Internet & Cross-AZ Egress Transfer',
        category: 'network',
        provider: defaultProvider,
        resourceType: 'Data Transfer Out',
        tier: `${estimatedEgressGb} GB / month`,
        monthlyCostUsd: egressCost,
        breakdown: `${estimatedEgressGb} GB @ $0.09/GB`
      });
      totalMonthly += egressCost;
      costByCategory['network'] = (costByCategory['network'] || 0) + egressCost;
    }

    // Optimization tips
    const optimizations: string[] = [];
    if (costByCategory['database'] > 300) {
      optimizations.push('Adopt Aurora Serverless v2 or scheduled scale-down during off-peak hours to reduce DB costs by ~35%.');
    }
    if (costByCategory['service'] > 500) {
      optimizations.push('Migrate x86 compute workloads to AWS Graviton 3 (ARM64) or Spot instances for up to 20-40% savings.');
    }
    if (costByCategory['cache'] && !costByCategory['database']) {
      optimizations.push('Standalone cache detected without primary database; verify persistence guarantees.');
    }
    if (itemizedCosts.some(i => i.resourceType.includes('NAT Gateway'))) {
      optimizations.push('Configure VPC Endpoints (PrivateLink) for S3 and DynamoDB to bypass NAT Gateway data processing fees ($0.045/GB).');
    }

    return {
      totalMonthlyCostUsd: Math.round(totalMonthly),
      annualProjectedCostUsd: Math.round(totalMonthly * 12),
      primaryProvider: defaultProvider,
      itemizedCosts,
      costByCategory,
      optimizations
    };
  }

  private static calculateNodeCost(node: ArchitectureGraphNode, provider: 'aws' | 'gcp' | 'azure'): ItemizedCostLine {
    const label = (node.label || node.id).toLowerCase();

    switch (node.category) {
      case 'database': {
        if (label.includes('dynamo') || label.includes('firestore') || label.includes('cosmos')) {
          return {
            nodeId: node.id,
            nodeLabel: node.label || node.id,
            category: 'database',
            provider,
            resourceType: provider === 'aws' ? 'DynamoDB On-Demand' : 'Cosmos DB Serverless',
            tier: '50M reads / 20M writes',
            monthlyCostUsd: 85,
            breakdown: 'On-demand read/write request units + 20GB storage'
          };
        }
        return {
          nodeId: node.id,
          nodeLabel: node.label || node.id,
          category: 'database',
          provider,
          resourceType: provider === 'aws' ? 'RDS Aurora PostgreSQL (Multi-AZ)' : 'Cloud SQL PostgreSQL',
          tier: 'db.r6g.xlarge (4 vCPU, 32GB RAM)',
          monthlyCostUsd: 360,
          breakdown: 'Primary + Standby replica in 2 Availability Zones + 250GB SSD'
        };
      }

      case 'cache': {
        return {
          nodeId: node.id,
          nodeLabel: node.label || node.id,
          category: 'cache',
          provider,
          resourceType: provider === 'aws' ? 'ElastiCache Redis Cluster' : 'Memorystore for Redis',
          tier: 'cache.r6g.large (2 nodes HA)',
          monthlyCostUsd: 145,
          breakdown: '2-node cluster with automatic failover, 13GB in-memory'
        };
      }

      case 'gateway': {
        return {
          nodeId: node.id,
          nodeLabel: node.label || node.id,
          category: 'gateway',
          provider,
          resourceType: provider === 'aws' ? 'Application Load Balancer (ALB)' : 'Cloud Load Balancing',
          tier: 'Standard Multi-AZ ALB',
          monthlyCostUsd: 42,
          breakdown: '$0.0225/hour base + LCUs processed'
        };
      }

      case 'queue': {
        return {
          nodeId: node.id,
          nodeLabel: node.label || node.id,
          category: 'queue',
          provider,
          resourceType: provider === 'aws' ? 'Amazon MSK (Managed Kafka)' : 'Google Cloud Pub/Sub',
          tier: 'kafka.m5.large (3 brokers)',
          monthlyCostUsd: 290,
          breakdown: '3-broker high throughput cluster + storage'
        };
      }

      case 'storage': {
        return {
          nodeId: node.id,
          nodeLabel: node.label || node.id,
          category: 'storage',
          provider,
          resourceType: provider === 'aws' ? 'Amazon S3 Standard' : 'Google Cloud Storage',
          tier: '500 GB Storage + GET/PUT Requests',
          monthlyCostUsd: 22,
          breakdown: 'Standard Tier @ $0.023/GB + 500k requests'
        };
      }

      default: {
        // Compute service / microservice
        return {
          nodeId: node.id,
          nodeLabel: node.label || node.id,
          category: 'service',
          provider,
          resourceType: provider === 'aws' ? 'AWS ECS Fargate (2 tasks)' : 'Google Cloud Run',
          tier: '2 tasks @ 1 vCPU, 2GB RAM',
          monthlyCostUsd: 72,
          breakdown: '2 active containers 24/7 across 2 Availability Zones'
        };
      }
    }
  }
}
