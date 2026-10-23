import { ArchitectureGraphAST, ArchitectureGraphNode, ArchitectureGraphEdge } from '../../services/architectureCompilerService';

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
  targetId: string;
  targetLabel: string;
  description: string;
  strideImpact: string;
  remediation: string;
  cvssScore: number;
}

export interface StrideAnalysisReport {
  overallRiskLevel: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  complianceHealthScore: number; // 0 to 100
  totalThreats: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  threats: ThreatVulnerability[];
  executiveSummary: string;
}

/**
 * Enterprise STRIDE Threat Modeling Engine
 * Automatically audits architecture graphs against Microsoft STRIDE criteria and zero-trust guidelines.
 */
export class StrideThreatEngine {
  public static analyze(ast: ArchitectureGraphAST): StrideAnalysisReport {
    const threats: ThreatVulnerability[] = [];
    const nodeLookup = new Map<string, ArchitectureGraphNode>();
    ast.nodes.forEach(n => nodeLookup.set(n.id, n));

    const boundaryLookup = new Map<string, string>(); // nodeId -> boundaryType
    if (ast.boundaries) {
      ast.boundaries.forEach(b => {
        b.childrenIds.forEach(cId => boundaryLookup.set(cId, b.type));
      });
    }

    // ── RULE 1: DIRECT CLIENT TO DATABASE / PERSISTENCE (Elevation of Privilege)
    for (const edge of ast.edges) {
      const src = nodeLookup.get(edge.source);
      const tgt = nodeLookup.get(edge.target);

      if (src?.category === 'client' && (tgt?.category === 'database' || tgt?.category === 'cache' || tgt?.category === 'storage')) {
        threats.push({
          id: `STRIDE-EOP-${edge.id}`,
          category: 'Elevation of Privilege',
          severity: 'CRITICAL',
          title: `Direct Client-to-${tgt.category.toUpperCase()} Exposure`,
          targetId: tgt.id,
          targetLabel: tgt.label || tgt.id,
          description: `Direct untrusted client connection detected from '${src.label || src.id}' to '${tgt.label || tgt.id}' without authentication or an intervening API Gateway / Application Service tier.`,
          strideImpact: 'An attacker can directly issue arbitrary SQL/database commands or exfiltrate private storage buckets.',
          remediation: `Place an API Gateway and authenticated Application Service in front of '${tgt.label || tgt.id}'. Never expose databases directly to public clients.`,
          cvssScore: 9.8
        });
      }
    }

    // ── RULE 2: UNENCRYPTED CLEAR-TEXT TRANSMISSION (Tampering & Information Disclosure)
    for (const edge of ast.edges) {
      const src = nodeLookup.get(edge.source);
      const tgt = nodeLookup.get(edge.target);
      const isClearText = edge.isEncrypted === false || (edge.protocol && (edge.protocol.toLowerCase() === 'http' || edge.protocol.toLowerCase() === 'ws'));

      if (isClearText) {
        threats.push({
          id: `STRIDE-TAMP-${edge.id}`,
          category: 'Tampering',
          severity: src?.category === 'client' ? 'CRITICAL' : 'HIGH',
          title: `Cleartext Unencrypted Wire Protocol on Edge '${edge.label || edge.id}'`,
          targetId: edge.id,
          targetLabel: `${src?.label || edge.source} -> ${tgt?.label || edge.target}`,
          description: `Network communication route is transmitted over unencrypted protocol (${edge.protocol || 'HTTP'}). Sensitive session cookies, JWTs, and payloads are subject to Man-in-the-Middle (MitM) inspection.`,
          strideImpact: 'Adversaries on the same network segment can read and modify payloads in transit.',
          remediation: 'Enforce TLS 1.3 / HTTPS encryption for all external and internal ingress routes.',
          cvssScore: src?.category === 'client' ? 8.2 : 6.5
        });
      }
    }

    // ── RULE 3: INGRESS WITHOUT AUTHENTICATION GATEWAY (Spoofing)
    const clientEdges = ast.edges.filter(e => {
      const src = nodeLookup.get(e.source);
      return src?.category === 'client';
    });

    for (const ce of clientEdges) {
      const tgt = nodeLookup.get(ce.target);
      if (tgt && tgt.category !== 'gateway') {
        threats.push({
          id: `STRIDE-SPOOF-${tgt.id}`,
          category: 'Spoofing',
          severity: 'HIGH',
          title: `Bypassed API Gateway on Target '${tgt.label || tgt.id}'`,
          targetId: tgt.id,
          targetLabel: tgt.label || tgt.id,
          description: `Public client enters service '${tgt.label || tgt.id}' directly without routing through a centralized API Gateway or Reverse Proxy with JWT validation.`,
          strideImpact: 'Identity spoofing, forged authorization headers, and uncontrolled credential abuse.',
          remediation: 'Route all public client entry points through an API Gateway with OAuth2/OIDC token verification.',
          cvssScore: 7.5
        });
      }
    }

    // ── RULE 4: UNPROTECTED MESSAGE QUEUES (Information Disclosure & Repudiation)
    for (const node of ast.nodes) {
      if (node.category === 'queue') {
        const upstreams = ast.edges.filter(e => e.target === node.id);
        const downstreams = ast.edges.filter(e => e.source === node.id);

        if (upstreams.length > 3 && downstreams.length === 1) {
          threats.push({
            id: `STRIDE-DOS-${node.id}`,
            category: 'Denial of Service',
            severity: 'MEDIUM',
            title: `Queue Consumer Starvation on '${node.label || node.id}'`,
            targetId: node.id,
            targetLabel: node.label || node.id,
            description: `Message queue has ${upstreams.length} ingress producers but only 1 consumer service, creating an asymmetric ingestion bottleneck and potential dead-letter overflow.`,
            strideImpact: 'Queue lag escalates leading to message drop and service starvation.',
            remediation: 'Autoscale queue worker consumers with Kafka consumer groups or SQS Dead Letter Queues (DLQ).',
            cvssScore: 5.3
          });
        }
      }
    }

    // ── RULE 5: BOUNDARY CROSSING WITHOUT NETWORK POLICIES (Tampering)
    for (const edge of ast.edges) {
      const srcBoundary = boundaryLookup.get(edge.source);
      const tgtBoundary = boundaryLookup.get(edge.target);

      if (srcBoundary && tgtBoundary && srcBoundary !== tgtBoundary) {
        if (srcBoundary === 'internet' && tgtBoundary === 'subnet') {
          threats.push({
            id: `STRIDE-TAMP-BOUNDARY-${edge.id}`,
            category: 'Tampering',
            severity: 'HIGH',
            title: `Direct DMZ Boundary Penetration: ${srcBoundary} -> ${tgtBoundary}`,
            targetId: edge.target,
            targetLabel: nodeLookup.get(edge.target)?.label || edge.target,
            description: `Traffic crosses trust boundary from '${srcBoundary}' directly into private '${tgtBoundary}' without DMZ inspection.`,
            strideImpact: 'Compromised public zone components can pivot laterally into secure private enclaves.',
            remediation: 'Insert Web Application Firewall (WAF) or DMZ proxy boundary with mTLS mutual verification.',
            cvssScore: 7.4
          });
        }
      }
    }

    // ── COMPUTE SCORE & HEALTH ───────────────────────────────────────────────
    let criticalCount = 0;
    let highCount = 0;
    let mediumCount = 0;
    let lowCount = 0;

    threats.forEach(t => {
      if (t.severity === 'CRITICAL') criticalCount++;
      else if (t.severity === 'HIGH') highCount++;
      else if (t.severity === 'MEDIUM') mediumCount++;
      else lowCount++;
    });

    const penalty = (criticalCount * 30) + (highCount * 15) + (mediumCount * 7) + (lowCount * 2);
    const complianceHealthScore = Math.max(0, Math.min(100, 100 - penalty));

    let overallRiskLevel: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
    if (criticalCount > 0) overallRiskLevel = 'CRITICAL';
    else if (highCount > 0) overallRiskLevel = 'HIGH';
    else if (mediumCount > 0) overallRiskLevel = 'MEDIUM';

    const executiveSummary = threats.length === 0
      ? 'Zero critical STRIDE vulnerabilities detected. Graph strictly follows zero-trust boundary isolation.'
      : `Audit detected ${threats.length} threat vectors (${criticalCount} Critical, ${highCount} High, ${mediumCount} Medium). Immediate remediation required for public data exposures.`;

    return {
      overallRiskLevel,
      complianceHealthScore,
      totalThreats: threats.length,
      criticalCount,
      highCount,
      mediumCount,
      lowCount,
      threats,
      executiveSummary
    };
  }
}
