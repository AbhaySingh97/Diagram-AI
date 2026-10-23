import { ArchitectureGraphAST, ArchitectureGraphNode, ArchitectureGraphEdge } from './architectureCompilerService';

export interface ThreatFinding {
  id: string;
  strideCategory: 'Spoofing' | 'Tampering' | 'Repudiation' | 'InformationDisclosure' | 'DenialOfService' | 'ElevationOfPrivilege';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  affectedNodes: string[];
  affectedEdges: string[];
  description: string;
  impact: string;
  remediation: string;
  complianceViolations: Array<'SOC2' | 'HIPAA' | 'PCI_DSS' | 'ISO27001'>;
}

export interface ComplianceScorecard {
  framework: 'SOC2' | 'HIPAA' | 'PCI_DSS' | 'ISO27001';
  status: 'PASS' | 'NEEDS_REVISION' | 'FAIL';
  score: number; // 0 - 100
  controlsFailed: string[];
}

export interface ThreatAuditReport {
  timestamp: string;
  diagramTitle: string;
  totalThreats: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  overallComplianceScore: number; // 0 - 100
  scorecards: ComplianceScorecard[];
  findings: ThreatFinding[];
  markdownReport: string;
}

/**
 * Enterprise STRIDE Threat Modeling & Compliance Auditor Engine
 */
export class ThreatModelingService {
  public static runAudit(ast: ArchitectureGraphAST): ThreatAuditReport {
    const findings: ThreatFinding[] = [];
    const nodeMap = new Map<string, ArchitectureGraphNode>(ast.nodes.map(n => [n.id, n]));

    // 1. Check: Elevation of Privilege & Spoofing — Direct Client to Database or Storage
    ast.edges.forEach(edge => {
      const src = nodeMap.get(edge.source);
      const tgt = nodeMap.get(edge.target);

      if (src && tgt) {
        if (src.category === 'client' && (tgt.category === 'database' || tgt.category === 'storage')) {
          findings.push({
            id: `stride-eop-${edge.id}`,
            strideCategory: 'ElevationOfPrivilege',
            severity: 'CRITICAL',
            title: `Direct Client-to-${tgt.category.toUpperCase()} Exposure`,
            affectedNodes: [src.id, tgt.id],
            affectedEdges: [edge.id],
            description: `Client node '${src.label}' directly communicates with backend persistent store '${tgt.label}'.`,
            impact: 'Complete bypass of authorization layers, direct data exfiltration, and arbitrary SQL/data manipulation.',
            remediation: 'Interpose an authenticated API Gateway and Service layer with zero-trust validation before database access.',
            complianceViolations: ['SOC2', 'PCI_DSS', 'HIPAA', 'ISO27001']
          });
        }
      }
    });

    // 2. Check: Tampering & Information Disclosure — Unencrypted Edge Across Boundaries
    ast.edges.forEach(edge => {
      const src = nodeMap.get(edge.source);
      const tgt = nodeMap.get(edge.target);
      const isCleartext = !edge.isEncrypted && (edge.protocol?.toLowerCase().includes('http') && !edge.protocol?.toLowerCase().includes('https'));

      if (src && tgt && (isCleartext || !edge.isEncrypted)) {
        if (src.parentBoundary !== tgt.parentBoundary || src.category === 'client') {
          findings.push({
            id: `stride-tamp-${edge.id}`,
            strideCategory: 'Tampering',
            severity: 'HIGH',
            title: `Unencrypted Transit Crossing Trust Boundary`,
            affectedNodes: [src.id, tgt.id],
            affectedEdges: [edge.id],
            description: `Route between '${src.label}' and '${tgt.label}' does not enforce TLS encryption across boundary.`,
            impact: 'Man-in-the-Middle (MitM) eavesdropping, cleartext token/payload extraction, and session hijacking.',
            remediation: 'Enforce TLS 1.3 / mTLS mutual certificate authentication on all ingress and egress boundary links.',
            complianceViolations: ['SOC2', 'PCI_DSS', 'HIPAA']
          });
        }
      }
    });

    // 3. Check: Denial of Service — Missing Rate Limiter or WAF in front of Gateway/Services
    const gateways = ast.nodes.filter(n => n.category === 'gateway');
    const hasWaf = ast.nodes.some(n => n.category === 'security' || n.label.toLowerCase().includes('waf') || n.label.toLowerCase().includes('shield'));

    if (gateways.length > 0 && !hasWaf) {
      findings.push({
        id: 'stride-dos-no-waf',
        strideCategory: 'DenialOfService',
        severity: 'MEDIUM',
        title: 'Missing Web Application Firewall (WAF) / Rate Limiting Shield',
        affectedNodes: gateways.map(g => g.id),
        affectedEdges: [],
        description: 'Public-facing gateways lack fronting WAF or DDoS mitigation shields (e.g. AWS WAF, Cloudflare Magic Transit).',
        impact: 'Vulnerability to HTTP flood attacks, slowloris DDoS, and brute-force credential stuffing.',
        remediation: 'Attach an automated rate limiter and WAF rule set in front of public ingress gateways.',
        complianceViolations: ['SOC2', 'ISO27001']
      });
    }

    // 4. Check: Repudiation — Unlogged Mutation Endpoints
    const databases = ast.nodes.filter(n => n.category === 'database');
    const hasAuditLog = ast.nodes.some(n => n.label.toLowerCase().includes('audit') || n.label.toLowerCase().includes('log'));

    if (databases.length > 0 && !hasAuditLog) {
      findings.push({
        id: 'stride-rep-audit',
        strideCategory: 'Repudiation',
        severity: 'MEDIUM',
        title: 'Missing Immutable Audit & Access Logging Store',
        affectedNodes: databases.map(d => d.id),
        affectedEdges: [],
        description: 'Architecture persists critical state in databases but lacks a dedicated immutable audit trail / SIEM sink.',
        impact: 'Inability to non-repudiably attribute unauthorized database mutations or privilege escalations during forensic reviews.',
        remediation: 'Deploy an AWS CloudTrail / centralized OpenSearch / Datadog audit sink capturing all mutating operations.',
        complianceViolations: ['SOC2', 'HIPAA', 'PCI_DSS']
      });
    }

    // 5. Check: Information Disclosure — Public Object Storage
    ast.nodes.filter(n => n.category === 'storage').forEach(store => {
      const publicEdges = ast.edges.filter(e => e.target === store.id && nodeMap.get(e.source)?.category === 'client');
      if (publicEdges.length > 0 || !store.parentBoundary) {
        findings.push({
          id: `stride-info-${store.id}`,
          strideCategory: 'InformationDisclosure',
          severity: 'HIGH',
          title: `Publicly Exposed Object Storage: ${store.label}`,
          affectedNodes: [store.id],
          affectedEdges: publicEdges.map(e => e.id),
          description: `Storage resource '${store.label}' is either outside a private VPC subnet or accepts direct traffic from clients.`,
          impact: 'Potential data leak of unencrypted customer artifacts, credentials, or personally identifiable information (PII).',
          remediation: 'Enable S3 Block Public Access, mandate KMS SSE encryption, and serve files solely via Pre-Signed URLs or CloudFront OAC.',
          complianceViolations: ['SOC2', 'HIPAA', 'PCI_DSS', 'ISO27001']
        });
      }
    });

    // Score calculations
    const criticalCount = findings.filter(f => f.severity === 'CRITICAL').length;
    const highCount = findings.filter(f => f.severity === 'HIGH').length;
    const mediumCount = findings.filter(f => f.severity === 'MEDIUM').length;
    const lowCount = findings.filter(f => f.severity === 'LOW').length;

    const penalty = criticalCount * 30 + highCount * 15 + mediumCount * 7 + lowCount * 3;
    const overallComplianceScore = Math.max(0, Math.min(100, 100 - penalty));

    const buildScorecard = (framework: ComplianceScorecard['framework']): ComplianceScorecard => {
      const relevantFindings = findings.filter(f => f.complianceViolations.includes(framework));
      const fwPenalty = relevantFindings.reduce((sum, f) => {
        if (f.severity === 'CRITICAL') return sum + 35;
        if (f.severity === 'HIGH') return sum + 20;
        if (f.severity === 'MEDIUM') return sum + 10;
        return sum + 4;
      }, 0);
      const score = Math.max(0, Math.min(100, 100 - fwPenalty));
      let status: ComplianceScorecard['status'] = 'PASS';
      if (score < 60 || relevantFindings.some(f => f.severity === 'CRITICAL')) status = 'FAIL';
      else if (score < 85) status = 'NEEDS_REVISION';

      return {
        framework,
        status,
        score,
        controlsFailed: relevantFindings.map(f => `${f.title} (${f.severity})`)
      };
    };

    const scorecards: ComplianceScorecard[] = [
      buildScorecard('SOC2'),
      buildScorecard('HIPAA'),
      buildScorecard('PCI_DSS'),
      buildScorecard('ISO27001')
    ];

    const markdownReport = this.generateMarkdownReport(ast.title || 'Architecture', overallComplianceScore, scorecards, findings);

    return {
      timestamp: new Date().toISOString(),
      diagramTitle: ast.title || 'Architecture',
      totalThreats: findings.length,
      criticalCount,
      highCount,
      mediumCount,
      lowCount,
      overallComplianceScore,
      scorecards,
      findings,
      markdownReport
    };
  }

  private static generateMarkdownReport(
    title: string,
    score: number,
    scorecards: ComplianceScorecard[],
    findings: ThreatFinding[]
  ): string {
    const lines: string[] = [
      `# 🛡️ STRIDE Threat Modeling & Compliance Audit Report`,
      `**Target:** ${title} | **Date:** ${new Date().toUTCString()} | **Overall Score:** ${score}/100`,
      '',
      `## 📊 Compliance Framework Scorecards`,
      '| Framework | Status | Score | Failed Controls |',
      '|-----------|--------|-------|-----------------|'
    ];

    scorecards.forEach(sc => {
      const badge = sc.status === 'PASS' ? '✅ PASS' : sc.status === 'NEEDS_REVISION' ? '⚠️ REVISE' : '❌ FAIL';
      lines.push(`| **${sc.framework}** | ${badge} | ${sc.score}% | ${sc.controlsFailed.length} controls flagged |`);
    });

    lines.push('', `## 🚨 Detected Security Vulnerabilities (${findings.length})`, '');

    if (findings.length === 0) {
      lines.push('🎉 **No security vulnerabilities found!** Your architecture satisfies STRIDE trust boundary requirements.');
    } else {
      findings.forEach((f, idx) => {
        const icon = f.severity === 'CRITICAL' ? '🔴' : f.severity === 'HIGH' ? '🟠' : '🟡';
        lines.push(
          `### ${idx + 1}. ${icon} [${f.severity}] ${f.title}`,
          `- **STRIDE Category:** \`${f.strideCategory}\``,
          `- **Affected Nodes:** ${f.affectedNodes.map(n => `\`${n}\``).join(', ')}`,
          `- **Description:** ${f.description}`,
          `- **Impact:** ${f.impact}`,
          `- **Remediation:** 💡 ${f.remediation}`,
          `- **Violated Standards:** ${f.complianceViolations.join(', ')}`,
          ''
        );
      });
    }

    return lines.join('\n');
  }
}
