import { ArchitectureGraphAST, ArchitectureGraphNode, ArchitectureGraphEdge, ArchitectureGraphBoundary, layoutArchitectureGraph, convertAstToDrawioXml } from './architectureCompilerService';

export interface IngestionResult {
  ast: ArchitectureGraphAST;
  xml: string;
  summary: string;
  nodesCount: number;
  routesCount: number;
}

export interface DriftDetectionResult {
  hasDrift: boolean;
  addedNodes: ArchitectureGraphNode[];
  removedNodes: ArchitectureGraphNode[];
  addedEdges: ArchitectureGraphEdge[];
  removedEdges: ArchitectureGraphEdge[];
  summary: string;
  prReviewComment: string;
}

/**
 * Enterprise Multi-Format Codebase Ingestion & AST Extraction Engine
 */
export class CodebaseIngestionService {
  /**
   * Ingests source code file and produces an Architecture Graph AST and Draw.io XML
   */
  public static async ingestFile(
    content: string,
    format: 'docker-compose' | 'kubernetes' | 'terraform' | 'prisma' | 'openapi' | 'sql',
    fileName?: string
  ): Promise<IngestionResult> {
    let rawAst: ArchitectureGraphAST;

    switch (format) {
      case 'docker-compose':
        rawAst = this.parseDockerCompose(content, fileName);
        break;
      case 'kubernetes':
        rawAst = this.parseKubernetesManifests(content, fileName);
        break;
      case 'terraform':
        rawAst = this.parseTerraformHcl(content, fileName);
        break;
      case 'prisma':
        rawAst = this.parsePrismaSchema(content, fileName);
        break;
      case 'openapi':
        rawAst = this.parseOpenApiSpec(content, fileName);
        break;
      case 'sql':
        rawAst = this.parseSqlDdl(content, fileName);
        break;
      default:
        throw new Error(`Unsupported codebase format: ${format}`);
    }

    // Run layout engine to arrange nodes and orthogonal routes
    const layoutedAst = await layoutArchitectureGraph(rawAst);
    const xml = convertAstToDrawioXml(layoutedAst);

    const summary = `Ingested ${format.toUpperCase()} (${layoutedAst.nodes.length} components, ${layoutedAst.edges.length} communication routes, ${layoutedAst.boundaries?.length || 0} boundaries)`;

    return {
      ast: layoutedAst,
      xml,
      summary,
      nodesCount: layoutedAst.nodes.length,
      routesCount: layoutedAst.edges.length
    };
  }

  /**
   * 1. Docker Compose Ingestion Parser
   */
  private static parseDockerCompose(content: string, fileName?: string): ArchitectureGraphAST {
    const nodes: ArchitectureGraphNode[] = [];
    const edges: ArchitectureGraphEdge[] = [];
    const boundaries: ArchitectureGraphBoundary[] = [
      {
        id: 'docker-network',
        label: 'Docker Network',
        type: 'private_network',
        childrenIds: []
      }
    ];

    // Simple robust regex parser for docker-compose YAML
    const serviceBlockRegex = /^[ \t]*([a-zA-Z0-9_-]+):[ \t]*$/gm;
    const lines = content.split('\n');

    let currentService: string | null = null;
    let currentImage: string | null = null;
    let currentPorts: string[] = [];
    let currentDependsOn: string[] = [];
    let insideServices = false;

    const commitCurrentService = () => {
      if (!currentService) return;
      const sId = `srv-${currentService}`;
      const category = this.guessCategory(currentService, currentImage);

      nodes.push({
        id: sId,
        label: currentService,
        category,
        technology: currentImage || undefined,
        metadata: {
          ports: [...currentPorts],
          dependsOn: [...currentDependsOn]
        }
      });
      boundaries[0].childrenIds.push(sId);

      // Create dependency edges
      currentDependsOn.forEach(dep => {
        edges.push({
          id: `edge-${sId}-to-srv-${dep}`,
          source: sId,
          target: `srv-${dep}`,
          label: 'depends_on / calls',
          protocol: 'TCP'
        });
      });
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      if (line.match(/^services:/)) {
        insideServices = true;
        continue;
      }
      if (line.match(/^(networks|volumes|version):/)) {
        insideServices = false;
        continue;
      }

      if (insideServices) {
        // Detect 2-space indented service declaration
        const sMatch = line.match(/^ {2}([a-zA-Z0-9_-]+):[ \t]*$/);
        if (sMatch) {
          commitCurrentService();
          currentService = sMatch[1];
          currentImage = null;
          currentPorts = [];
          currentDependsOn = [];
          continue;
        }

        // Detect image
        const imgMatch = trimmed.match(/^image:\s*([^\s#]+)/);
        if (imgMatch) {
          currentImage = imgMatch[1];
        }

        // Detect ports
        const portMatch = trimmed.match(/^-\s*["']?(\d+:\d+)["']?/);
        if (portMatch) {
          currentPorts.push(portMatch[1]);
        }

        // Detect depends_on list items
        const depMatch = trimmed.match(/^-\s*([a-zA-Z0-9_-]+)$/);
        if (depMatch && currentService) {
          currentDependsOn.push(depMatch[1]);
        }
      }
    }
    commitCurrentService();

    return {
      title: fileName || 'Docker Compose Architecture',
      nodes,
      edges,
      boundaries
    };
  }

  /**
   * 2. Kubernetes Manifests Parser
   */
  private static parseKubernetesManifests(content: string, fileName?: string): ArchitectureGraphAST {
    const nodes: ArchitectureGraphNode[] = [];
    const edges: ArchitectureGraphEdge[] = [];
    const boundaries: ArchitectureGraphBoundary[] = [
      {
        id: 'k8s-cluster',
        label: 'Kubernetes Cluster',
        type: 'kubernetes_cluster',
        childrenIds: []
      }
    ];

    // Split multi-document YAML by '---'
    const docs = content.split(/^---$/m);

    docs.forEach((doc, idx) => {
      const kindMatch = doc.match(/kind:\s*([A-Za-z]+)/);
      const nameMatch = doc.match(/metadata:\s*[\r\n]+(?:[ \t]+[^\r\n]+[\r\n]+)*?[ \t]+name:\s*([A-Za-z0-9_-]+)/);

      if (kindMatch && nameMatch) {
        const kind = kindMatch[1];
        const name = nameMatch[1];
        const id = `k8s-${kind.toLowerCase()}-${name}`;

        let category: ArchitectureGraphNode['category'] = 'service';
        if (kind === 'Ingress') category = 'gateway';
        else if (kind === 'Service') category = 'gateway';
        else if (kind === 'StatefulSet') category = 'database';
        else if (kind === 'ConfigMap' || kind === 'Secret') category = 'storage';

        nodes.push({
          id,
          label: `${name}\n[${kind}]`,
          category,
          technology: `K8s ${kind}`
        });
        boundaries[0].childrenIds.push(id);
      }
    });

    // Wire Ingress to Services, and Services to Deployments
    nodes.forEach(src => {
      if (src.category === 'gateway') {
        nodes.forEach(tgt => {
          if (tgt.category === 'service' && tgt.id !== src.id) {
            edges.push({
              id: `edge-${src.id}-${tgt.id}`,
              source: src.id,
              target: tgt.id,
              label: 'routes / proxies',
              protocol: 'ClusterIP'
            });
          }
        });
      }
    });

    return {
      title: fileName || 'Kubernetes Cluster Architecture',
      nodes,
      edges,
      boundaries
    };
  }

  /**
   * 3. Terraform HCL Parser
   */
  private static parseTerraformHcl(content: string, fileName?: string): ArchitectureGraphAST {
    const nodes: ArchitectureGraphNode[] = [];
    const edges: ArchitectureGraphEdge[] = [];
    const boundaries: ArchitectureGraphBoundary[] = [
      {
        id: 'aws-vpc-boundary',
        label: 'AWS Cloud VPC',
        type: 'vpc',
        childrenIds: []
      }
    ];

    // Match resource "type" "name" {
    const resourceRegex = /resource\s+"([a-zA-Z0-9_-]+)"\s+"([a-zA-Z0-9_-]+)"\s*\{([^}]*)\}/g;
    let match: RegExpExecArray | null;

    while ((match = resourceRegex.exec(content)) !== null) {
      const type = match[1];
      const name = match[2];
      const body = match[3];
      const id = `${type}.${name}`;

      let category: ArchitectureGraphNode['category'] = 'service';
      if (type.includes('lb') || type.includes('gateway') || type.includes('api_gateway')) category = 'gateway';
      else if (type.includes('db') || type.includes('rds') || type.includes('dynamo')) category = 'database';
      else if (type.includes('s3') || type.includes('bucket')) category = 'storage';
      else if (type.includes('sqs') || type.includes('sns') || type.includes('kinesis')) category = 'queue';
      else if (type.includes('elasticache') || type.includes('redis')) category = 'cache';
      else if (type.includes('security_group') || type.includes('iam') || type.includes('waf')) category = 'security';

      nodes.push({
        id,
        label: `${name}\n[${type}]`,
        category,
        technology: type,
        cloudProvider: 'aws'
      });
      boundaries[0].childrenIds.push(id);

      // Check references inside body (e.g. aws_s3_bucket.my_bucket.arn)
      nodes.forEach(existing => {
        if (existing.id !== id && body.includes(existing.id)) {
          edges.push({
            id: `edge-${id}-${existing.id}`,
            source: id,
            target: existing.id,
            label: 'references',
            protocol: 'IAM/VPC'
          });
        }
      });
    }

    return {
      title: fileName || 'Terraform Infrastructure Architecture',
      nodes,
      edges,
      boundaries
    };
  }

  /**
   * 4. Prisma Schema Parser
   */
  private static parsePrismaSchema(content: string, fileName?: string): ArchitectureGraphAST {
    const nodes: ArchitectureGraphNode[] = [];
    const edges: ArchitectureGraphEdge[] = [];
    const scalarTypes = new Set(['String', 'Int', 'Boolean', 'DateTime', 'Float', 'Json', 'Bytes', 'Decimal', 'BigInt']);

    // First pass: collect model names
    const modelNames = new Set<string>();
    const modelBlocks = new Map<string, string>();
    const modelRegex = /model\s+([A-Za-z0-9_-]+)\s*\{([^}]*)\}/g;
    let match: RegExpExecArray | null;

    while ((match = modelRegex.exec(content)) !== null) {
      const modelName = match[1];
      modelNames.add(modelName);
      modelBlocks.set(modelName, match[2]);
    }

    modelNames.forEach((modelName) => {
      const id = `model-${modelName}`;
      nodes.push({
        id,
        label: modelName,
        category: 'database',
        technology: 'Prisma Entity'
      });

      const body = modelBlocks.get(modelName) || '';
      const lines = body.split('\n');
      lines.forEach((line) => {
        const words = line.trim().split(/\s+/);
        if (words.length >= 2) {
          const typeCandidate = words[1].replace('[]', '').replace('?', '');
          if (
            typeCandidate !== modelName &&
            !scalarTypes.has(typeCandidate) &&
            modelNames.has(typeCandidate)
          ) {
            const targetId = `model-${typeCandidate}`;
            edges.push({
              id: `rel-${id}-${targetId}`,
              source: id,
              target: targetId,
              label: '1:N Relation',
              protocol: 'FOREIGN KEY'
            });
          }
        }
      });
    });

    // Deduplicate bidirectional edges (e.g. User->Post and Post->User)
    const uniqueEdges: ArchitectureGraphEdge[] = [];
    const edgePairSet = new Set<string>();
    edges.forEach((e) => {
      const pairKey = [e.source, e.target].sort().join('<->');
      if (!edgePairSet.has(pairKey)) {
        edgePairSet.add(pairKey);
        uniqueEdges.push(e);
      }
    });

    return {
      title: fileName || 'Prisma Database Schema Graph',
      nodes,
      edges: uniqueEdges
    };
  }

  /**
   * 5. OpenAPI / Swagger Spec Parser
   */
  private static parseOpenApiSpec(content: string, fileName?: string): ArchitectureGraphAST {
    let spec: any;
    try {
      spec = JSON.parse(content);
    } catch {
      // In case it is YAML or raw text, provide a sensible fallback
      spec = { paths: {} };
    }

    const nodes: ArchitectureGraphNode[] = [];
    const edges: ArchitectureGraphEdge[] = [];

    const gatewayId = 'api-gateway';
    nodes.push({
      id: gatewayId,
      label: spec.info?.title || 'API Gateway',
      category: 'gateway',
      technology: 'OpenAPI 3.0'
    });

    const paths = spec.paths || {};
    const tagsMap = new Map<string, string[]>();

    Object.keys(paths).forEach(pathKey => {
      const methods = paths[pathKey];
      Object.keys(methods).forEach(method => {
        const op = methods[method];
        const tag = op.tags?.[0] || pathKey.split('/')[1] || 'default';
        if (!tagsMap.has(tag)) tagsMap.set(tag, []);
        tagsMap.get(tag)!.push(`${method.toUpperCase()} ${pathKey}`);
      });
    });

    tagsMap.forEach((endpoints, tag) => {
      const serviceId = `svc-${tag.toLowerCase()}`;
      nodes.push({
        id: serviceId,
        label: `${tag.toUpperCase()} Service\n(${endpoints.length} routes)`,
        category: 'service',
        technology: 'REST Microservice',
        metadata: { endpoints }
      });

      edges.push({
        id: `edge-${gatewayId}-${serviceId}`,
        source: gatewayId,
        target: serviceId,
        label: 'HTTP/REST',
        protocol: 'HTTPS'
      });
    });

    return {
      title: spec.info?.title || fileName || 'OpenAPI Architecture',
      nodes,
      edges
    };
  }

  /**
   * 6. SQL DDL Parser
   */
  private static parseSqlDdl(content: string, fileName?: string): ArchitectureGraphAST {
    const nodes: ArchitectureGraphNode[] = [];
    const edges: ArchitectureGraphEdge[] = [];

    const tableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([`"']?)([A-Za-z0-9_-]+)\1\s*\(([\s\S]*?)\);/gi;
    let match: RegExpExecArray | null;

    while ((match = tableRegex.exec(content)) !== null) {
      const tableName = match[2];
      const tableBody = match[3];
      const tableId = `tbl-${tableName}`;

      nodes.push({
        id: tableId,
        label: tableName,
        category: 'database',
        technology: 'SQL Table'
      });

      // Match FOREIGN KEY (...) REFERENCES target_table(...)
      const fkRegex = /FOREIGN\s+KEY\s*\([^)]+\)\s*REFERENCES\s+([`"']?)([A-Za-z0-9_-]+)\1/gi;
      let fkMatch: RegExpExecArray | null;
      while ((fkMatch = fkRegex.exec(tableBody)) !== null) {
        const targetTable = fkMatch[2];
        const targetId = `tbl-${targetTable}`;
        edges.push({
          id: `fk-${tableId}-${targetId}`,
          source: tableId,
          target: targetId,
          label: 'FK Reference',
          protocol: 'SQL'
        });
      }
    }

    return {
      title: fileName || 'Relational Database Schema',
      nodes,
      edges
    };
  }

  /**
   * 7. Source Code AST & Monorepo Call-Graph Extractor
   * Scans application code files (JS/TS, Go, Python, Protobuf) for:
   * - Fetch / Axios HTTP service-to-service URLs
   * - gRPC .proto service definitions and RPC methods
   * - Kafka & RabbitMQ publishers and topic listeners
   */
  public static parseSourceCodeAst(
    files: Array<{ path: string; content: string }>,
    repoName = 'Monorepo Application System'
  ): ArchitectureGraphAST {
    const serviceNodesMap = new Map<string, ArchitectureGraphNode>();
    const edges: ArchitectureGraphEdge[] = [];
    const eventTopicsMap = new Map<string, { producers: string[]; consumers: string[] }>();

    // Helper to derive service name from path
    const getServiceNameFromPath = (path: string): string => {
      const normalized = path.replace(/\\/g, '/');
      const parts = normalized.split('/');
      const svcIdx = parts.findIndex(p => p === 'services' || p === 'apps' || p === 'packages' || p === 'microservices');
      if (svcIdx !== -1 && parts[svcIdx + 1]) {
        return parts[svcIdx + 1];
      }
      return parts[0] || 'core-service';
    };

    // First Pass: Discover Services
    files.forEach(f => {
      const svcName = getServiceNameFromPath(f.path);
      const svcId = `svc-${svcName.toLowerCase().replace(/[^a-z0-9_-]/g, '-')}`;

      if (!serviceNodesMap.has(svcId)) {
        serviceNodesMap.set(svcId, {
          id: svcId,
          label: `${svcName.toUpperCase()} Service`,
          category: 'service',
          technology: f.path.endsWith('.go') ? 'Go Microservice' : f.path.endsWith('.py') ? 'Python FastAPI' : 'Node.js / Express'
        });
      }
    });

    // Second Pass: Parse AST Patterns & Service-to-Service Calls
    files.forEach(f => {
      const callerSvcName = getServiceNameFromPath(f.path);
      const callerSvcId = `svc-${callerSvcName.toLowerCase().replace(/[^a-z0-9_-]/g, '-')}`;
      const content = f.content;

      // 1. HTTP / Axios / Fetch calls: e.g. "http://order-service:8080/..." or "http://payment-api/..."
      const httpRegex = /https?:\/\/([a-zA-Z0-9_-]+)(?::[0-9]+)?(?:\/[^\s"']*)?/g;
      let httpMatch: RegExpExecArray | null;
      while ((httpMatch = httpRegex.exec(content)) !== null) {
        const targetHost = httpMatch[1];
        if (targetHost && targetHost !== 'localhost' && targetHost !== '127.0.0.1' && targetHost !== 'example') {
          const targetSvcId = `svc-${targetHost.toLowerCase().replace(/[^a-z0-9_-]/g, '-')}`;
          if (!serviceNodesMap.has(targetSvcId)) {
            serviceNodesMap.set(targetSvcId, {
              id: targetSvcId,
              label: `${targetHost.toUpperCase()} Service`,
              category: this.guessCategory(targetHost, null),
              technology: 'REST Microservice'
            });
          }

          if (callerSvcId !== targetSvcId) {
            edges.push({
              id: `call-${callerSvcId}-${targetSvcId}`,
              source: callerSvcId,
              target: targetSvcId,
              label: 'REST / HTTP',
              protocol: 'HTTP/1.1'
            });
          }
        }
      }

      // 2. gRPC Protobuf Definitions: service OrderService { rpc CreateOrder (...) returns (...); }
      if (f.path.endsWith('.proto')) {
        const protoServiceRegex = /service\s+([A-Za-z0-9_]+)\s*\{([^}]*)\}/g;
        let protoMatch: RegExpExecArray | null;
        while ((protoMatch = protoServiceRegex.exec(content)) !== null) {
          const grpcServiceName = protoMatch[1];
          const protoSvcId = `grpc-${grpcServiceName.toLowerCase()}`;
          if (!serviceNodesMap.has(protoSvcId)) {
            serviceNodesMap.set(protoSvcId, {
              id: protoSvcId,
              label: `${grpcServiceName}\n(gRPC Server)`,
              category: 'service',
              technology: 'gRPC Protobuf'
            });
          }
        }
      }

      // 3. Kafka / Event Bus Topics: e.g. @KafkaListener(topics = "order.created") or kafka.send("order.created")
      const kafkaListenerRegex = /(?:@KafkaListener|subscribe|consume)\s*\(\s*(?:topics\s*=\s*)?["']([^"']+)["']/g;
      let listenerMatch: RegExpExecArray | null;
      while ((listenerMatch = kafkaListenerRegex.exec(content)) !== null) {
        const topic = listenerMatch[1];
        if (!eventTopicsMap.has(topic)) eventTopicsMap.set(topic, { producers: [], consumers: [] });
        eventTopicsMap.get(topic)!.consumers.push(callerSvcId);
      }

      const kafkaProducerRegex = /(?:send|publish|produce)\s*\(\s*["']([^"']+)["']/g;
      let producerMatch: RegExpExecArray | null;
      while ((producerMatch = kafkaProducerRegex.exec(content)) !== null) {
        const topic = producerMatch[1];
        if (!eventTopicsMap.has(topic)) eventTopicsMap.set(topic, { producers: [], consumers: [] });
        eventTopicsMap.get(topic)!.producers.push(callerSvcId);
      }
    });

    // 4. Materialize Event Bus & Kafka Topics
    eventTopicsMap.forEach((participants, topicName) => {
      const topicNodeId = `topic-${topicName.replace(/[^a-z0-9_-]/gi, '-')}`;
      serviceNodesMap.set(topicNodeId, {
        id: topicNodeId,
        label: `Kafka Topic:\n${topicName}`,
        category: 'queue',
        technology: 'Apache Kafka'
      });

      // Connect producers -> topic
      participants.producers.forEach(prodId => {
        edges.push({
          id: `pub-${prodId}-${topicNodeId}`,
          source: prodId,
          target: topicNodeId,
          label: 'Produce Event',
          protocol: 'Kafka'
        });
      });

      // Connect topic -> consumers
      participants.consumers.forEach(consId => {
        edges.push({
          id: `sub-${topicNodeId}-${consId}`,
          source: topicNodeId,
          target: consId,
          label: 'Consume Event',
          protocol: 'Kafka'
        });
      });
    });

    // Deduplicate edges
    const uniqueEdges: ArchitectureGraphEdge[] = [];
    const edgeKeySet = new Set<string>();
    edges.forEach(e => {
      const key = `${e.source}->${e.target}`;
      if (!edgeKeySet.has(key)) {
        edgeKeySet.add(key);
        uniqueEdges.push(e);
      }
    });

    return {
      title: repoName,
      nodes: Array.from(serviceNodesMap.values()),
      edges: uniqueEdges
    };
  }

  /**
   * Live Architecture Drift Detection & PR Review Automation
   */
  public static detectArchitectureDrift(
    baseline: ArchitectureGraphAST,
    current: ArchitectureGraphAST
  ): DriftDetectionResult {
    const baselineNodeMap = new Map(baseline.nodes.map(n => [n.id, n]));
    const currentNodeMap = new Map(current.nodes.map(n => [n.id, n]));

    const addedNodes = current.nodes.filter(n => !baselineNodeMap.has(n.id));
    const removedNodes = baseline.nodes.filter(n => !currentNodeMap.has(n.id));

    const baselineEdgeKeys = new Set(baseline.edges.map(e => `${e.source}->${e.target}`));
    const currentEdgeKeys = new Set(current.edges.map(e => `${e.source}->${e.target}`));

    const addedEdges = current.edges.filter(e => !baselineEdgeKeys.has(`${e.source}->${e.target}`));
    const removedEdges = baseline.edges.filter(e => !currentEdgeKeys.has(`${e.source}->${e.target}`));

    const hasDrift = addedNodes.length > 0 || removedNodes.length > 0 || addedEdges.length > 0 || removedEdges.length > 0;

    // Generate markdown diff comment for GitHub PRs
    const prLines: string[] = [
      '### 🔍 Architecture Drift Analysis (Diagram AI Invariant Checker)',
      hasDrift ? '⚠️ **Architecture Invariants have drifted between baseline and current commit:**' : '✅ **No architecture drift detected.** Canvas is in sync with codebase.',
      ''
    ];

    if (addedNodes.length > 0) {
      prLines.push('#### ➕ Added Services / Components:');
      addedNodes.forEach(n => prLines.push(`- **${n.label.replace('\n', ' ')}** (\`${n.category}\`${n.technology ? ` - ${n.technology}` : ''})`));
      prLines.push('');
    }

    if (removedNodes.length > 0) {
      prLines.push('#### ➖ Removed Services / Components:');
      removedNodes.forEach(n => prLines.push(`- **${n.label.replace('\n', ' ')}** (\`${n.category}\`)`));
      prLines.push('');
    }

    if (addedEdges.length > 0) {
      prLines.push('#### 🔗 New Communication Routes:');
      addedEdges.forEach(e => prLines.push(`- \`${e.source}\` ➔ \`${e.target}\` (${e.protocol || 'TCP'})`));
      prLines.push('');
    }

    if (removedEdges.length > 0) {
      prLines.push('#### ✂️ Severed Routes:');
      removedEdges.forEach(e => prLines.push(`- \`${e.source}\` ➔ \`${e.target}\``));
      prLines.push('');
    }

    const prReviewComment = prLines.join('\n');
    const summary = hasDrift
      ? `Drift Detected: +${addedNodes.length} / -${removedNodes.length} nodes, +${addedEdges.length} / -${removedEdges.length} routes`
      : 'Zero drift detected.';

    return {
      hasDrift,
      addedNodes,
      removedNodes,
      addedEdges,
      removedEdges,
      summary,
      prReviewComment
    };
  }

  private static guessCategory(name: string, image?: string | null): ArchitectureGraphNode['category'] {
    const s = `${name} ${image || ''}`.toLowerCase();
    if (s.includes('redis') || s.includes('memcached')) return 'cache';
    if (s.includes('postgres') || s.includes('mysql') || s.includes('mongo') || s.includes('mariadb')) return 'database';
    if (s.includes('kafka') || s.includes('rabbit') || s.includes('nats') || s.includes('activemq')) return 'queue';
    if (s.includes('nginx') || s.includes('traefik') || s.includes('caddy') || s.includes('kong') || s.includes('envoy')) return 'gateway';
    if (s.includes('auth') || s.includes('keycloak') || s.includes('vault')) return 'security';
    if (s.includes('minio') || s.includes('storage') || s.includes('s3')) return 'storage';
    return 'service';
  }
}
