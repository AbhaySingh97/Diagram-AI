import { ArchitectureGraphAST } from '../../services/architectureCompilerService';
import { StrideThreatEngine, StrideAnalysisReport } from './StrideThreatEngine';

export interface FrameworkCheckItem {
  controlId: string;
  framework: 'SOC2' | 'HIPAA' | 'PCI-DSS' | 'ISO27001';
  name: string;
  status: 'COMPLIANT' | 'NON_COMPLIANT' | 'WARNING';
  details: string;
  remediationAction?: string;
}

export interface ComplianceScorecard {
  framework: 'SOC2' | 'HIPAA' | 'PCI-DSS' | 'ISO27001';
  score: number; // 0 to 100
  status: 'PASSED' | 'FAILED' | 'ATTENTION_REQUIRED';
  passedCount: number;
  failedCount: number;
  checks: FrameworkCheckItem[];
}

export interface EnterpriseComplianceReport {
  overallScore: number;
  soc2: ComplianceScorecard;
  hipaa: ComplianceScorecard;
  pciDss: ComplianceScorecard;
  iso27001: ComplianceScorecard;
  markdownAuditReport: string;
}

/**
 * Enterprise Compliance Auditor Engine
 * Assesses architecture against industry standards (SOC2, HIPAA, PCI-DSS, ISO27001).
 */
export class ComplianceAuditEngine {
  public static audit(ast: ArchitectureGraphAST): EnterpriseComplianceReport {
    const strideReport = StrideThreatEngine.analyze(ast);
    const hasUnencryptedEdges = ast.edges.some(e => e.isEncrypted === false || (e.protocol && (e.protocol.toLowerCase() === 'http' || e.protocol.toLowerCase() === 'ws')));
    const hasDirectDbExposure = strideReport.threats.some(t => t.id.startsWith('STRIDE-EOP'));
    const hasGateway = ast.nodes.some(n => n.category === 'gateway');
    const hasDatabases = ast.nodes.some(n => n.category === 'database');
    const hasAuditLogging = ast.nodes.some(n => (n.label || '').toLowerCase().includes('log') || (n.label || '').toLowerCase().includes('audit') || (n.label || '').toLowerCase().includes('monitor'));

    // ── 1. SOC 2 TYPE II EVALUATION ──────────────────────────────────────────
    const soc2Checks: FrameworkCheckItem[] = [
      {
        controlId: 'CC6.1',
        framework: 'SOC2',
        name: 'Logical Access Controls (API Gateway / Perimeter Ingress)',
        status: hasGateway ? 'COMPLIANT' : 'NON_COMPLIANT',
        details: hasGateway ? 'Centralized ingress gateway validates client requests.' : 'No API Gateway or Reverse Proxy detected in topology.',
        remediationAction: hasGateway ? undefined : 'Deploy an API Gateway with central authentication.'
      },
      {
        controlId: 'CC6.6',
        framework: 'SOC2',
        name: 'Boundary Protection & Network Segmentation',
        status: hasDirectDbExposure ? 'NON_COMPLIANT' : 'COMPLIANT',
        details: hasDirectDbExposure ? 'Database tier directly reachable from untrusted clients.' : 'Perimeter trust boundaries maintained.',
        remediationAction: hasDirectDbExposure ? 'Isolate databases into private VPC subnets.' : undefined
      },
      {
        controlId: 'CC6.7',
        framework: 'SOC2',
        name: 'Data Transmission Confidentiality (TLS in Transit)',
        status: hasUnencryptedEdges ? 'NON_COMPLIANT' : 'COMPLIANT',
        details: hasUnencryptedEdges ? 'Unencrypted HTTP/cleartext routes detected in graph.' : 'All inter-service and ingress communication routes are encrypted.',
        remediationAction: hasUnencryptedEdges ? 'Upgrade all edges to TLS 1.3 / HTTPS.' : undefined
      },
      {
        controlId: 'CC7.2',
        framework: 'SOC2',
        name: 'System Monitoring and Security Logging',
        status: hasAuditLogging ? 'COMPLIANT' : 'WARNING',
        details: hasAuditLogging ? 'Monitoring or logging collector present in topology.' : 'No dedicated logging/telemetry service detected (e.g., Datadog, CloudWatch, Prometheus).',
        remediationAction: hasAuditLogging ? undefined : 'Add a central observability collector node to the architecture.'
      }
    ];

    const soc2Score = this.calculateScore(soc2Checks);

    // ── 2. HIPAA SECURITY RULE ──────────────────────────────────────────────
    const hipaaChecks: FrameworkCheckItem[] = [
      {
        controlId: '164.312(a)(1)',
        framework: 'HIPAA',
        name: 'Access Control for ePHI Storage',
        status: hasDirectDbExposure ? 'NON_COMPLIANT' : 'COMPLIANT',
        details: hasDirectDbExposure ? 'Direct DB route violates HIPAA access control specifications.' : 'Database isolation complies with ePHI access rules.',
        remediationAction: hasDirectDbExposure ? 'Enforce multi-factor access through application microservices.' : undefined
      },
      {
        controlId: '164.312(e)(1)',
        framework: 'HIPAA',
        name: 'Transmission Security (End-to-End Encryption of ePHI)',
        status: hasUnencryptedEdges ? 'NON_COMPLIANT' : 'COMPLIANT',
        details: hasUnencryptedEdges ? 'Cleartext transit violates HIPAA transmission encryption standards.' : 'Transit encryption active across data paths.',
        remediationAction: hasUnencryptedEdges ? 'Enforce mTLS and TLS 1.3 encryption for all data transit.' : undefined
      },
      {
        controlId: '164.312(b)',
        framework: 'HIPAA',
        name: 'Audit Controls (Activity Tracking)',
        status: hasAuditLogging ? 'COMPLIANT' : 'WARNING',
        details: hasAuditLogging ? 'Audit logging verified.' : 'Audit logs missing for PHI transactions.',
        remediationAction: hasAuditLogging ? undefined : 'Provision immutable audit log store (e.g. S3 Object Lock).'
      }
    ];

    const hipaaScore = this.calculateScore(hipaaChecks);

    // ── 3. PCI-DSS v4.0 ─────────────────────────────────────────────────────
    const pciChecks: FrameworkCheckItem[] = [
      {
        controlId: 'Req 1.2',
        framework: 'PCI-DSS',
        name: 'Cardholder Data Environment (CDE) Boundary Firewall',
        status: hasGateway ? 'COMPLIANT' : 'NON_COMPLIANT',
        details: hasGateway ? 'Perimeter traffic controlled via gateway.' : 'Missing perimeter firewall/gateway control.',
        remediationAction: hasGateway ? undefined : 'Deploy AWS WAF and ALB at the network edge.'
      },
      {
        controlId: 'Req 1.3',
        framework: 'PCI-DSS',
        name: 'Prohibit Direct Public Access to CDE Databases',
        status: hasDirectDbExposure ? 'NON_COMPLIANT' : 'COMPLIANT',
        details: hasDirectDbExposure ? 'CRITICAL PCI VIOLATION: Database accessible directly from public client.' : 'Database protected in isolated private tier.',
        remediationAction: hasDirectDbExposure ? 'Immediately sever direct public route to databases.' : undefined
      },
      {
        controlId: 'Req 4.1',
        framework: 'PCI-DSS',
        name: 'Strong Cryptography for Cardholder Data in Transit',
        status: hasUnencryptedEdges ? 'NON_COMPLIANT' : 'COMPLIANT',
        details: hasUnencryptedEdges ? 'Unencrypted protocols detected.' : 'Strong cryptographic protocols validated.',
        remediationAction: hasUnencryptedEdges ? 'Disable TLS < 1.2 and unencrypted HTTP.' : undefined
      }
    ];

    const pciScore = this.calculateScore(pciChecks);

    // ── 4. ISO/IEC 27001:2022 ───────────────────────────────────────────────
    const isoChecks: FrameworkCheckItem[] = [
      {
        controlId: 'A.8.20',
        framework: 'ISO27001',
        name: 'Network Security and Segregation',
        status: hasDirectDbExposure ? 'NON_COMPLIANT' : 'COMPLIANT',
        details: hasDirectDbExposure ? 'Network segregation compromised by direct persistence exposure.' : 'Network segmentation verified.',
        remediationAction: hasDirectDbExposure ? 'Implement security group isolation and private VPC subnets.' : undefined
      },
      {
        controlId: 'A.8.24',
        framework: 'ISO27001',
        name: 'Use of Cryptography',
        status: hasUnencryptedEdges ? 'NON_COMPLIANT' : 'COMPLIANT',
        details: hasUnencryptedEdges ? 'Cleartext routes detected.' : 'Cryptography applied in transit.',
        remediationAction: hasUnencryptedEdges ? 'Enforce enterprise cryptographic standards across all endpoints.' : undefined
      }
    ];

    const isoScore = this.calculateScore(isoChecks);

    // Overall Score
    const overallScore = Math.round((soc2Score.score + hipaaScore.score + pciScore.score + isoScore.score) / 4);

    // Generate Markdown Report
    const markdownAuditReport = this.generateMarkdownReport(overallScore, soc2Score, hipaaScore, pciScore, isoScore, strideReport);

    return {
      overallScore,
      soc2: soc2Score,
      hipaa: hipaaScore,
      pciDss: pciScore,
      iso27001: isoScore,
      markdownAuditReport
    };
  }

  private static calculateScore(checks: FrameworkCheckItem[]): ComplianceScorecard {
    let passed = 0;
    let failed = 0;

    checks.forEach(c => {
      if (c.status === 'COMPLIANT') passed++;
      else if (c.status === 'NON_COMPLIANT') failed++;
      else passed += 0.5; // Warning
    });

    const score = Math.round((passed / checks.length) * 100);
    const status = score >= 85 ? 'PASSED' : score >= 60 ? 'ATTENTION_REQUIRED' : 'FAILED';

    return {
      framework: checks[0].framework,
      score,
      status,
      passedCount: passed,
      failedCount: failed,
      checks
    };
  }

  private static generateMarkdownReport(
    overall: number,
    soc2: ComplianceScorecard,
    hipaa: ComplianceScorecard,
    pci: ComplianceScorecard,
    iso: ComplianceScorecard,
    stride: StrideAnalysisReport
  ): string {
    return [
      '# Enterprise Architecture Security & Compliance Audit Report',
      `**Generated:** ${new Date().toUTCString()}  `,
      `**Overall Architecture Compliance Score:** \`${overall}/100\` (${overall >= 80 ? '🟢 PASSED' : overall >= 60 ? '🟡 ATTENTION REQUIRED' : '🔴 NON-COMPLIANT'})\n`,
      '---',
      '## 1. Regulatory Framework Scorecards',
      `| Framework | Status | Score | Passed Controls | Non-Compliant Controls |`,
      `| :--- | :--- | :---: | :---: | :---: |`,
      `| **SOC 2 Type II** | \`${soc2.status}\` | **${soc2.score}%** | ${soc2.passedCount} | ${soc2.failedCount} |`,
      `| **HIPAA Security Rule** | \`${hipaa.status}\` | **${hipaa.score}%** | ${hipaa.passedCount} | ${hipaa.failedCount} |`,
      `| **PCI-DSS v4.0** | \`${pci.status}\` | **${pci.score}%** | ${pci.passedCount} | ${pci.failedCount} |`,
      `| **ISO/IEC 27001** | \`${iso.status}\` | **${iso.score}%** | ${iso.passedCount} | ${iso.failedCount} |`,
      '',
      '---',
      '## 2. STRIDE Threat Vector Audit',
      `**Threat Severity Breakdown:** ${stride.criticalCount} Critical | ${stride.highCount} High | ${stride.mediumCount} Medium`,
      '',
      stride.threats.length === 0
        ? '> ✅ **Clean Audit:** No active STRIDE vulnerabilities or perimeter breaches detected.'
        : stride.threats.map((t, idx) => [
            `### ${idx + 1}. [${t.severity}] ${t.title}`,
            `- **Category:** ${t.category}`,
            `- **Target Element:** \`${t.targetLabel}\``,
            `- **CVSS Base Score:** \`${t.cvssScore}\``,
            `- **Description:** ${t.description}`,
            `- **STRIDE Impact:** ${t.strideImpact}`,
            `- **Remediation Action:** ${t.remediation}`,
            ''
          ].join('\n')).join('\n'),
      '---',
      '## 3. Corrective Action Roadmap',
      '1. **Perimeter Hardening:** Sever all direct client-to-database routes immediately and route via an authenticated API Gateway.',
      '2. **Cryptographic Enforcement:** Ensure all internal and ingress edges specify TLS 1.3 encryption (`isEncrypted: true`).',
      '3. **Observability:** Integrate an audit logging and telemetry pipeline for compliance attestation evidence.'
    ].join('\n');
  }
}
