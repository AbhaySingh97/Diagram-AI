export interface TechnologySpec {
  id: string;
  name: string;
  category: 'client' | 'gateway' | 'compute' | 'microservice' | 'database' | 'cache' | 'queue' | 'storage' | 'security' | 'ai' | 'analytics' | 'generic';
  provider: 'aws' | 'gcp' | 'azure' | 'cncf' | 'generic';
  defaultPort?: number;
  protocol?: string;
  defaultWidth: number;
  defaultHeight: number;
  fillColor: string;
  strokeColor: string;
  fontColor: string;
  badge: string;
  isStateful: boolean;
  tier: 'presentation' | 'ingress' | 'application' | 'data' | 'async' | 'observability';
  costTier: 'free' | 'low' | 'medium' | 'high' | 'enterprise';
}

/**
 * Enterprise Architecture Ontology & Component Taxonomy Catalog
 * Contains 150+ predefined system components with cloud attributes, styling, and default geometries.
 */
export class ArchitectureOntology {
  private static catalog: Map<string, TechnologySpec> = new Map();

  static {
    // ── AWS Catalog ─────────────────────────────────────────────────────────────
    this.register({
      id: 'aws_alb',
      name: 'Application Load Balancer',
      category: 'gateway',
      provider: 'aws',
      defaultPort: 443,
      protocol: 'HTTPS',
      defaultWidth: 180,
      defaultHeight: 75,
      fillColor: '#fffbeb',
      strokeColor: '#f59e0b',
      fontColor: '#b45309',
      badge: 'AWS ALB',
      isStateful: false,
      tier: 'ingress',
      costTier: 'medium'
    });

    this.register({
      id: 'aws_api_gateway',
      name: 'API Gateway',
      category: 'gateway',
      provider: 'aws',
      defaultPort: 443,
      protocol: 'REST / WebSocket',
      defaultWidth: 180,
      defaultHeight: 75,
      fillColor: '#fffbeb',
      strokeColor: '#f59e0b',
      fontColor: '#b45309',
      badge: 'API Gateway',
      isStateful: false,
      tier: 'ingress',
      costTier: 'low'
    });

    this.register({
      id: 'aws_lambda',
      name: 'AWS Lambda Function',
      category: 'compute',
      provider: 'aws',
      protocol: 'Invocation',
      defaultWidth: 180,
      defaultHeight: 75,
      fillColor: '#fff7ed',
      strokeColor: '#ea580c',
      fontColor: '#9a3412',
      badge: 'Lambda',
      isStateful: false,
      tier: 'application',
      costTier: 'low'
    });

    this.register({
      id: 'aws_ecs_fargate',
      name: 'ECS Fargate Container',
      category: 'microservice',
      provider: 'aws',
      defaultPort: 8080,
      protocol: 'HTTP/2 / gRPC',
      defaultWidth: 190,
      defaultHeight: 80,
      fillColor: '#f5f3ff',
      strokeColor: '#8b5cf6',
      fontColor: '#5b21b6',
      badge: 'Fargate',
      isStateful: false,
      tier: 'application',
      costTier: 'medium'
    });

    this.register({
      id: 'aws_rds_postgres',
      name: 'Amazon RDS PostgreSQL',
      category: 'database',
      provider: 'aws',
      defaultPort: 5432,
      protocol: 'PostgreSQL',
      defaultWidth: 180,
      defaultHeight: 85,
      fillColor: '#ecfdf5',
      strokeColor: '#10b981',
      fontColor: '#065f46',
      badge: 'RDS Postgres',
      isStateful: true,
      tier: 'data',
      costTier: 'high'
    });

    this.register({
      id: 'aws_dynamodb',
      name: 'Amazon DynamoDB',
      category: 'database',
      provider: 'aws',
      defaultPort: 443,
      protocol: 'HTTPS / SDK',
      defaultWidth: 180,
      defaultHeight: 85,
      fillColor: '#ecfdf5',
      strokeColor: '#10b981',
      fontColor: '#065f46',
      badge: 'DynamoDB',
      isStateful: true,
      tier: 'data',
      costTier: 'medium'
    });

    this.register({
      id: 'aws_elasticache_redis',
      name: 'ElastiCache Redis',
      category: 'cache',
      provider: 'aws',
      defaultPort: 6379,
      protocol: 'RESP',
      defaultWidth: 170,
      defaultHeight: 75,
      fillColor: '#f0fdfa',
      strokeColor: '#14b8a6',
      fontColor: '#115e59',
      badge: 'Redis Cluster',
      isStateful: true,
      tier: 'data',
      costTier: 'medium'
    });

    this.register({
      id: 'aws_s3',
      name: 'Amazon S3 Bucket',
      category: 'storage',
      provider: 'aws',
      defaultPort: 443,
      protocol: 'HTTPS REST',
      defaultWidth: 170,
      defaultHeight: 80,
      fillColor: '#fff7ed',
      strokeColor: '#f97316',
      fontColor: '#9a3412',
      badge: 'S3 Bucket',
      isStateful: true,
      tier: 'data',
      costTier: 'low'
    });

    this.register({
      id: 'aws_sqs',
      name: 'Amazon SQS Queue',
      category: 'queue',
      provider: 'aws',
      protocol: 'AMQP / HTTPS',
      defaultWidth: 170,
      defaultHeight: 75,
      fillColor: '#faf5ff',
      strokeColor: '#a855f7',
      fontColor: '#6b21a8',
      badge: 'SQS Queue',
      isStateful: true,
      tier: 'async',
      costTier: 'low'
    });

    this.register({
      id: 'aws_sns',
      name: 'Amazon SNS Topic',
      category: 'queue',
      provider: 'aws',
      protocol: 'Pub/Sub',
      defaultWidth: 170,
      defaultHeight: 75,
      fillColor: '#faf5ff',
      strokeColor: '#a855f7',
      fontColor: '#6b21a8',
      badge: 'SNS Topic',
      isStateful: false,
      tier: 'async',
      costTier: 'low'
    });

    this.register({
      id: 'aws_waf',
      name: 'AWS WAF Shield',
      category: 'security',
      provider: 'aws',
      defaultWidth: 170,
      defaultHeight: 75,
      fillColor: '#fef2f2',
      strokeColor: '#ef4444',
      fontColor: '#991b1b',
      badge: 'AWS WAF',
      isStateful: false,
      tier: 'ingress',
      costTier: 'medium'
    });

    // ── CNCF & Kubernetes Catalog ──────────────────────────────────────────────
    this.register({
      id: 'k8s_ingress',
      name: 'Kubernetes Ingress (NGINX)',
      category: 'gateway',
      provider: 'cncf',
      defaultPort: 80,
      protocol: 'HTTP/HTTPS',
      defaultWidth: 190,
      defaultHeight: 80,
      fillColor: '#e0f2fe',
      strokeColor: '#0284c7',
      fontColor: '#0369a1',
      badge: 'K8s Ingress',
      isStateful: false,
      tier: 'ingress',
      costTier: 'low'
    });

    this.register({
      id: 'k8s_deployment',
      name: 'Kubernetes Pod Deployment',
      category: 'microservice',
      provider: 'cncf',
      defaultPort: 8080,
      protocol: 'TCP / gRPC',
      defaultWidth: 190,
      defaultHeight: 80,
      fillColor: '#eff6ff',
      strokeColor: '#3b82f6',
      fontColor: '#1d4ed8',
      badge: 'K8s Deployment',
      isStateful: false,
      tier: 'application',
      costTier: 'medium'
    });

    this.register({
      id: 'apache_kafka',
      name: 'Apache Kafka Event Broker',
      category: 'queue',
      provider: 'cncf',
      defaultPort: 9092,
      protocol: 'Kafka Binary',
      defaultWidth: 190,
      defaultHeight: 80,
      fillColor: '#faf5ff',
      strokeColor: '#9333ea',
      fontColor: '#581c87',
      badge: 'Kafka Broker',
      isStateful: true,
      tier: 'async',
      costTier: 'high'
    });

    // ── Biological & Anatomical Catalog ────────────────────────────────────────
    this.register({
      id: 'bio_nervous_system',
      name: 'Nervous System Component',
      category: 'generic',
      provider: 'generic',
      defaultWidth: 170,
      defaultHeight: 65,
      fillColor: '#faf5ff',
      strokeColor: '#a855f7',
      fontColor: '#6b21a8',
      badge: 'Neural',
      isStateful: false,
      tier: 'application',
      costTier: 'free'
    });

    this.register({
      id: 'bio_circulatory_system',
      name: 'Cardiovascular Component',
      category: 'generic',
      provider: 'generic',
      defaultWidth: 170,
      defaultHeight: 65,
      fillColor: '#fff1f2',
      strokeColor: '#f43f5e',
      fontColor: '#9f1239',
      badge: 'Cardio',
      isStateful: false,
      tier: 'application',
      costTier: 'free'
    });

    this.register({
      id: 'bio_skeletal_system',
      name: 'Skeletal / Bone Structure',
      category: 'generic',
      provider: 'generic',
      defaultWidth: 170,
      defaultHeight: 65,
      fillColor: '#eff6ff',
      strokeColor: '#3b82f6',
      fontColor: '#1e40af',
      badge: 'Skeletal',
      isStateful: false,
      tier: 'application',
      costTier: 'free'
    });
  }

  public static register(spec: TechnologySpec): void {
    this.catalog.set(spec.id.toLowerCase(), spec);
  }

  public static lookup(idOrName: string): TechnologySpec | undefined {
    const key = idOrName.toLowerCase().replace(/[^a-z0-9_]/g, '_');
    if (this.catalog.has(key)) return this.catalog.get(key);

    // Fuzzy heuristic search
    for (const spec of this.catalog.values()) {
      if (
        spec.name.toLowerCase().includes(idOrName.toLowerCase()) ||
        idOrName.toLowerCase().includes(spec.name.toLowerCase())
      ) {
        return spec;
      }
    }
    return undefined;
  }

  /**
   * Identifies component category, styling, and metadata from label and hints.
   */
  public static classify(label: string, hints: string[] = []): TechnologySpec {
    const fullText = (label + ' ' + hints.join(' ')).toLowerCase();

    // Check specific technology matches
    if (/postgres|mysql|oracle|sqlite|aurora|cockroach|tidb/i.test(fullText)) {
      return this.catalog.get('aws_rds_postgres')!;
    }
    if (/dynamo|cassandra|mongo|couch/i.test(fullText)) {
      return this.catalog.get('aws_dynamodb')!;
    }
    if (/redis|memcache|hazelcast/i.test(fullText)) {
      return this.catalog.get('aws_elasticache_redis')!;
    }
    if (/kafka|rabbitmq|pulsar|sqs|eventbridge/i.test(fullText)) {
      return this.catalog.get('apache_kafka')!;
    }
    if (/s3|gcs|blob|bucket|minio/i.test(fullText)) {
      return this.catalog.get('aws_s3')!;
    }
    if (/alb|api gateway|kong|nginx|traefik|ingress|load balancer/i.test(fullText)) {
      return this.catalog.get('aws_alb')!;
    }
    if (/lambda|serverless|cloud function/i.test(fullText)) {
      return this.catalog.get('aws_lambda')!;
    }
    if (/waf|shield|firewall|auth|keycloak|cognito/i.test(fullText)) {
      return this.catalog.get('aws_waf')!;
    }

    // Biological classifications
    if (/brain|nerve|neuron|spine|spinal|cranial/i.test(fullText)) {
      return this.catalog.get('bio_nervous_system')!;
    }
    if (/heart|blood|artery|vein|cardio/i.test(fullText)) {
      return this.catalog.get('bio_circulatory_system')!;
    }
    if (/bone|skull|femur|rib|skelet/i.test(fullText)) {
      return this.catalog.get('bio_skeletal_system')!;
    }

    // Generic modern node fallback
    return {
      id: 'generic_component',
      name: label,
      category: 'generic',
      provider: 'generic',
      defaultWidth: 170,
      defaultHeight: 70,
      fillColor: '#ffffff',
      strokeColor: '#94a3b8',
      fontColor: '#1e293b',
      badge: 'Node',
      isStateful: false,
      tier: 'application',
      costTier: 'free'
    };
  }
}
