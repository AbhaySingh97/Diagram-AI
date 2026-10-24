import { parseXmlToSemanticGraph, serializePositionedGraphToDrawioXml } from './layoutEngine';
import type { SemanticNode, SemanticEdge, SemanticDiagramGraph } from './layoutEngine';
import { layoutSemanticGraphWithElk } from './elkLayoutEngine';

export type StrideCategory =
  | 'Spoofing'
  | 'Tampering'
  | 'Repudiation'
  | 'Information Disclosure'
  | 'Denial of Service'
  | 'Elevation of Privilege';

export interface ThreatVulnerability {
  id: string;
  category: StrideCategory;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  description: string;
  impactedComponents: string[];
  remediation: string;
  complianceImpact: string[];
}

export interface SecurityAuditResult {
  overallSecurityScore: number; // 0 - 100
  soc2Score: number;
  hipaaScore: number;
  pciScore: number;
  threats: ThreatVulnerability[];
  criticalThreatCount: number;
  highThreatCount: number;
  trustBoundariesDetected: Array<{ name: string; nodeCount: number; zone: number }>;
  auditMarkdownReport: string;
}

/**
 * Runs automated STRIDE Threat Modeling and SOC2/HIPAA compliance audit on a Draw.io diagram.
 */
export function runSecurityThreatAudit(xml: string, diagramTitle = 'Architecture'): SecurityAuditResult {
  const graph = parseXmlToSemanticGraph(xml);
  const nodes = graph.nodes || [];
  const edges = graph.edges || [];

  const threats: ThreatVulnerability[] = [];

  // 1. Classify Nodes into Trust Zones
  const zoneMap = new Map<string, number>();
  nodes.forEach((n) => {
    const l = (n.label || '').toLowerCase();
    if (l.includes('user') || l.includes('client') || l.includes('browser') || l.includes('mobile') || l.includes('external')) {
      zoneMap.set(n.id, 0); // Public Internet
    } else if (l.includes('gateway') || l.includes('waf') || l.includes('alb') || l.includes('ingress') || l.includes('cdn')) {
      zoneMap.set(n.id, 1); // DMZ / Ingress
    } else if (l.includes('db') || l.includes('database') || l.includes('postgres') || l.includes('mysql') || l.includes('s3') || l.includes('vault')) {
      zoneMap.set(n.id, 3); // Isolated Data Vault
    } else {
      zoneMap.set(n.id, 2); // Private VPC / Microservices
    }
  });

  const nodeMap = new Map<string, string>();
  nodes.forEach((n) => nodeMap.set(n.id, n.label));

  // 2. Rule 1: Elevation of Privilege - Direct Public Access to Database
  edges.forEach((e) => {
    const from = e.from || e.source || '';
    const to = e.to || e.target || '';
    const fromZone = zoneMap.get(from) ?? 2;
    const toZone = zoneMap.get(to) ?? 2;

    if (fromZone === 0 && toZone === 3) {
      threats.push({
        id: `threat_eop_${from}_${to}`,
        category: 'Elevation of Privilege',
        severity: 'CRITICAL',
        title: 'Direct Public Internet Access to Database Tier',
        description: `External component "${nodeMap.get(from)}" directly connects to isolated database/storage "${nodeMap.get(to)}" without passing through an authenticated API Gateway or DMZ.`,
        impactedComponents: [nodeMap.get(from) || from, nodeMap.get(to) || to],
        remediation: `Place an API Gateway or Application Load Balancer in front of the database and enforce JWT authentication in private subnets.`,
        complianceImpact: ['SOC2 CC6.1', 'HIPAA 164.312(a)(1)', 'PCI-DSS Req 1.3']
      });
    }

    // Rule 2: Tampering - Cleartext unencrypted connection across boundary
    const isUnencrypted = (e.label || '').toLowerCase().includes('http') && !(e.label || '').toLowerCase().includes('https');
    if (isUnencrypted && (fromZone !== toZone)) {
      threats.push({
        id: `threat_tamper_${from}_${to}`,
        category: 'Tampering',
        severity: 'HIGH',
        title: 'Unencrypted Cleartext HTTP Connection Crossing Trust Boundary',
        description: `Connection from "${nodeMap.get(from)}" to "${nodeMap.get(to)}" uses plaintext HTTP across different network security zones.`,
        impactedComponents: [nodeMap.get(from) || from, nodeMap.get(to) || to],
        remediation: `Enforce TLS 1.3 encryption in transit with mutual TLS (mTLS) certificate verification.`,
        complianceImpact: ['SOC2 CC6.6', 'HIPAA 164.312(e)(1)', 'PCI-DSS Req 4.1']
      });
    }
  });

  // 3. Rule 3: Denial of Service - Missing Ingress Rate Limiting
  const hasGateway = nodes.some((n) => (n.label || '').toLowerCase().includes('gateway') || (n.label || '').toLowerCase().includes('waf'));
  if (!hasGateway && nodes.length > 3) {
    threats.push({
      id: 'threat_dos_gateway',
      category: 'Denial of Service',
      severity: 'HIGH',
      title: 'Missing WAF & Ingress Rate-Limiting Protection',
      description: 'The architecture does not feature a Web Application Firewall (WAF) or API Rate Limiter to throttle volumetric DDoS attacks.',
      impactedComponents: nodes.map((n) => n.label),
      remediation: 'Deploy AWS WAF or Cloudflare Rate Limiting with token-bucket algorithmic throttling.',
      complianceImpact: ['SOC2 CC6.8', 'PCI-DSS Req 6.6']
    });
  }

  // 4. Rule 4: Information Disclosure - Public Object Storage
  nodes.forEach((n) => {
    const l = (n.label || '').toLowerCase();
    if (l.includes('s3') || l.includes('bucket') || l.includes('storage')) {
      threats.push({
        id: `threat_infosec_${n.id}`,
        category: 'Information Disclosure',
        severity: 'MEDIUM',
        title: `Unverified Public Access Block on Object Storage "${n.label}"`,
        description: `Storage container "${n.label}" must enforce S3 Block Public Access and server-side KMS encryption.`,
        impactedComponents: [n.label],
        remediation: 'Enable S3 Block Public Access (BPA) and encrypt with customer-managed AWS KMS keys (SSE-KMS).',
        complianceImpact: ['SOC2 CC6.3', 'HIPAA 164.312(a)(2)(iv)', 'PCI-DSS Req 3.4']
      });
    }
  });

  // 5. Rule 5: Repudiation - Audit Logging & Telemetry
  const hasLogging = nodes.some((n) => (n.label || '').toLowerCase().includes('log') || (n.label || '').toLowerCase().includes('prometheus') || (n.label || '').toLowerCase().includes('audit') || (n.label || '').toLowerCase().includes('grafana'));
  if (!hasLogging && nodes.length > 2) {
    threats.push({
      id: 'threat_repudiation_audit',
      category: 'Repudiation',
      severity: 'MEDIUM',
      title: 'Missing Centralized Audit Logging & SIEM Ingestion',
      description: 'The system lacks an immutable centralized audit trail for admin actions and security event repudiation.',
      impactedComponents: ['All Services'],
      remediation: 'Connect system audit logs to an immutable OpenSearch, Datadog, or AWS CloudTrail SIEM pipeline.',
      complianceImpact: ['SOC2 CC7.2', 'HIPAA 164.312(b)', 'PCI-DSS Req 10.1']
    });
  }

  // 6. Calculate Scores
  const criticalCount = threats.filter((t) => t.severity === 'CRITICAL').length;
  const highCount = threats.filter((t) => t.severity === 'HIGH').length;
  const mediumCount = threats.filter((t) => t.severity === 'MEDIUM').length;

  const deductions = criticalCount * 25 + highCount * 12 + mediumCount * 5;
  const overallSecurityScore = Math.max(20, Math.min(100, 100 - deductions));
  const soc2Score = Math.max(25, Math.min(100, 95 - criticalCount * 30 - highCount * 10));
  const hipaaScore = Math.max(20, Math.min(100, 92 - criticalCount * 35 - highCount * 15));
  const pciScore = Math.max(15, Math.min(100, 90 - criticalCount * 40 - highCount * 15));

  const trustBoundariesDetected = [
    { name: 'Zone 0: Public Internet / External Clients', nodeCount: Array.from(zoneMap.values()).filter((z) => z === 0).length, zone: 0 },
    { name: 'Zone 1: DMZ / Ingress & WAF', nodeCount: Array.from(zoneMap.values()).filter((z) => z === 1).length, zone: 1 },
    { name: 'Zone 2: Private VPC & Microservices', nodeCount: Array.from(zoneMap.values()).filter((z) => z === 2).length, zone: 2 },
    { name: 'Zone 3: Isolated Data Vault & Databases', nodeCount: Array.from(zoneMap.values()).filter((z) => z === 3).length, zone: 3 }
  ];

  // 7. Generate Markdown Report
  const auditMarkdownReport = [
    `# 🛡️ STRIDE Threat Model & Compliance Audit Report`,
    `**System:** ${diagramTitle}`,
    `**Date:** ${new Date().toLocaleDateString()}`,
    `**Overall Security Score:** ${overallSecurityScore} / 100`,
    ``,
    `## 📊 Compliance Scorecard`,
    `* **SOC 2 Type II Readiness:** ${soc2Score}%`,
    `* **HIPAA Security Rule (45 CFR § 164.312):** ${hipaaScore}%`,
    `* **PCI-DSS v4.0 Level 1:** ${pciScore}%`,
    ``,
    `## 🚨 Identified STRIDE Vulnerabilities (${threats.length})`,
    ...threats.map((t, idx) => `### ${idx + 1}. [${t.severity}] ${t.title}\n* **Category:** ${t.category}\n* **Description:** ${t.description}\n* **Remediation:** ${t.remediation}\n* **Impacted Standards:** ${t.complianceImpact.join(', ')}\n`)
  ].join('\n');

  return {
    overallSecurityScore,
    soc2Score,
    hipaaScore,
    pciScore,
    threats,
    criticalThreatCount: criticalCount,
    highThreatCount: highCount,
    trustBoundariesDetected,
    auditMarkdownReport
  };
}

export interface RemediationResult {
  remediatedXml: string;
  patchesApplied: number;
  fixes: string[];
}

/**
 * 1-Click Automated STRIDE Remediation Engine
 * Automatically patches architectural vulnerabilities:
 * - Inserts API Gateway & Application Service between untrusted clients and databases
 * - Enforces TLS 1.3 encryption across all communication pathways
 * - Encapsulates backend persistence into secure VPC and subnet boundaries
 */
export async function autoRemediateDiagram(xml: string, diagramTitle = 'Architecture'): Promise<RemediationResult> {
  const graph = parseXmlToSemanticGraph(xml);
  const nodes = [...graph.nodes];
  let edges = [...graph.edges];
  const containers = graph.containers ? [...graph.containers] : [];
  const fixes: string[] = [];

  // 1. Identify Client and Database Nodes
  const isClient = (n: SemanticNode) => {
    const l = (n.label || '').toLowerCase();
    return l.includes('client') || l.includes('user') || l.includes('browser') || l.includes('mobile');
  };

  const isDatabase = (n: SemanticNode) => {
    const l = (n.label || '').toLowerCase();
    return l.includes('db') || l.includes('database') || l.includes('postgres') || l.includes('mysql') || l.includes('redis') || l.includes('storage') || l.includes('s3');
  };

  const isGateway = (n: SemanticNode) => {
    const l = (n.label || '').toLowerCase();
    return l.includes('gateway') || l.includes('ingress') || l.includes('waf') || l.includes('alb') || l.includes('proxy');
  };

  let gatewayNode = nodes.find(isGateway);

  // 2. Sever direct Client -> DB routes
  const safeEdges: SemanticEdge[] = [];

  for (const edge of edges) {
    const srcNode = nodes.find(n => n.id === edge.from);
    const tgtNode = nodes.find(n => n.id === edge.to);

    if (srcNode && tgtNode && isClient(srcNode) && isDatabase(tgtNode)) {
      // Direct Client to DB violation detected!
      if (!gatewayNode) {
        gatewayNode = {
          id: 'auto_sec_gateway',
          label: 'API Gateway & WAF\n(Rate-Limiting & JWT)',
          type: 'gateway',
          width: 180,
          height: 75
        };
        nodes.push(gatewayNode);
        fixes.push('Injected Perimeter API Gateway & Web Application Firewall (WAF) to terminate public access.');
      }

      // Check if an intermediary application service exists
      let serviceNode: SemanticNode | undefined = nodes.find(n => !isClient(n) && !isDatabase(n) && !isGateway(n));
      if (!serviceNode) {
        serviceNode = {
          id: 'auto_sec_service',
          label: 'App Service\n(OAuth2 Authenticated)',
          type: 'microservice',
          width: 175,
          height: 70
        };
        nodes.push(serviceNode);
        fixes.push('Created secure Application Tier microservice to broker database operations.');
      }

      // Rewire: Client -> Gateway -> Service -> Database
      safeEdges.push({
        from: srcNode.id,
        to: gatewayNode.id,
        label: 'HTTPS (TLS 1.3)',
        style: 'solid'
      });

      safeEdges.push({
        from: gatewayNode.id,
        to: serviceNode.id,
        label: 'gRPC / mTLS',
        style: 'solid'
      });

      safeEdges.push({
        from: serviceNode.id,
        to: tgtNode.id,
        label: 'Encrypted SQL / TLS',
        style: 'solid'
      });

      fixes.push(`Severed direct connection '${srcNode.label} -> ${tgtNode.label}' and routed through authenticated gateway tier.`);
    } else {
      // Upgrade any unencrypted or cleartext edges
      const edgeLabel = (edge.label || '').toLowerCase();
      if (!edgeLabel.includes('https') && !edgeLabel.includes('tls') && !edgeLabel.includes('grpc') && !edgeLabel.includes('ssl')) {
        safeEdges.push({
          ...edge,
          label: 'HTTPS (TLS 1.3)',
          style: 'solid'
        });
        fixes.push(`Upgraded edge '${srcNode?.label || edge.from} -> ${tgtNode?.label || edge.to}' to TLS 1.3 transmission encryption.`);
      } else {
        safeEdges.push(edge);
      }
    }
  }

  edges = safeEdges;

  // 3. Ensure Private VPC Container wraps backend resources
  const backendNodeIds = nodes.filter(n => !isClient(n)).map(n => n.id);
  const existingVpc = containers.find(c => c.label.toLowerCase().includes('vpc') || c.label.toLowerCase().includes('cloud') || c.label.toLowerCase().includes('private'));

  if (!existingVpc && backendNodeIds.length > 0) {
    containers.push({
      id: 'auto_sec_vpc',
      label: 'Secure Cloud VPC (Zero-Trust Network)',
      nodeIds: backendNodeIds,
      style: 'dashed'
    });
    fixes.push('Encapsulated all backend services and data stores inside a dedicated Zero-Trust Private VPC boundary.');
  }

  // 4. Re-run ELK deterministic orthogonal layout
  const updatedGraph: SemanticDiagramGraph = {
    title: diagramTitle,
    direction: 'LR',
    nodes,
    edges,
    containers
  };

  const positioned = await layoutSemanticGraphWithElk(updatedGraph, {
    algorithm: 'layered',
    direction: 'RIGHT',
    nodeSpacing: 75,
    layerSpacing: 110,
    edgeRouting: 'ORTHOGONAL'
  });

  const remediatedXml = serializePositionedGraphToDrawioXml(positioned, diagramTitle);

  return {
    remediatedXml,
    patchesApplied: fixes.length,
    fixes
  };
}
