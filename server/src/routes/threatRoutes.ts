import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware';
import { ThreatModelingService } from '../services/threatModelingService';
import { parseDrawioXmlToAst, ArchitectureGraphAST } from '../services/architectureCompilerService';
import { logRequestAudit } from '../services/auditService';
import { StrideThreatEngine } from '../engine/security/StrideThreatEngine';
import { ComplianceAuditEngine } from '../engine/security/ComplianceAuditEngine';

const router = Router();
const prisma = new PrismaClient();

function resolveAst(req: AuthRequest): ArchitectureGraphAST {
  const { ast, xml } = req.body;
  if (ast && Array.isArray(ast.nodes)) return ast;
  if (xml && typeof xml === 'string') return parseDrawioXmlToAst(xml);
  throw new Error('Valid Architecture AST or Draw.io XML must be provided.');
}

// POST /threat/audit — Run automated STRIDE threat analysis and compliance scoring
router.post('/audit', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ast = resolveAst(req);
    const auditReport = ThreatModelingService.runAudit(ast);

    const soc2 = auditReport.scorecards.find(s => s.framework === 'SOC2')?.status || 'NEEDS_REVISION';
    const hipaa = auditReport.scorecards.find(s => s.framework === 'HIPAA')?.status || 'NEEDS_REVISION';
    const pciDss = auditReport.scorecards.find(s => s.framework === 'PCI_DSS')?.status || 'NEEDS_REVISION';

    // Persist audit record in DB
    const threatRecord = await prisma.threatAuditRecord.create({
      data: {
        userId: req.user!.id,
        diagramId: req.body.diagramId || null,
        threatsCount: auditReport.totalThreats,
        highRiskCount: auditReport.criticalCount + auditReport.highCount,
        complianceScore: auditReport.overallComplianceScore,
        soc2Status: soc2,
        hipaaStatus: hipaa,
        pciDssStatus: pciDss,
        auditReportMd: auditReport.markdownReport
      }
    });

    await logRequestAudit(req, 'THREAT_AUDIT', 'ThreatAuditRecord', threatRecord.id, {
      threatsCount: auditReport.totalThreats,
      score: auditReport.overallComplianceScore
    });

    return res.json({
      success: true,
      auditId: threatRecord.id,
      report: auditReport
    });
  } catch (err: any) {
    console.error('[ThreatRoutes] Audit Error:', err);
    return res.status(500).json({ error: 'AUDIT_FAILED', message: err.message });
  }
});

// POST /threat/stride — Granular STRIDE threat taxonomy & CVSS analysis
router.post('/stride', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ast = resolveAst(req);
    const strideReport = StrideThreatEngine.analyze(ast);
    return res.json({ success: true, strideReport });
  } catch (err: any) {
    return res.status(400).json({ error: 'STRIDE_AUDIT_FAILED', message: err.message });
  }
});

// POST /threat/compliance — SOC2, HIPAA, PCI-DSS, ISO27001 regulatory scorecard
router.post('/compliance', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ast = resolveAst(req);
    const complianceReport = ComplianceAuditEngine.audit(ast);
    return res.json({ success: true, complianceReport });
  } catch (err: any) {
    return res.status(400).json({ error: 'COMPLIANCE_AUDIT_FAILED', message: err.message });
  }
});

// GET /threat/audit/:id — Retrieve prior audit report
router.get('/audit/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const audit = await prisma.threatAuditRecord.findFirst({
      where: { id: req.params.id, userId: req.user!.id }
    });
    if (!audit) return res.status(404).json({ error: 'NOT_FOUND', message: 'Audit report not found.' });
    return res.json({ audit });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

export default router;
