import { Router, Response } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware';
import { requireFeature } from '../middleware/entitlementMiddleware';
import { logRequestAudit } from '../services/auditService';

const router = Router();

// POST /export/drawio-xml — Sanitize and export pure Draw.io XML
router.post('/drawio-xml', authMiddleware, requireFeature('export_enabled', 'BASIC'), async (req: AuthRequest, res: Response) => {
  try {
    const { xml, title } = req.body;
    if (!xml) return res.status(400).json({ error: 'INVALID_INPUT', message: 'xml is required.' });

    // XXE Attack Defense: Reject external entities, SYSTEM/PUBLIC identifiers
    if (typeof xml === 'string' && (/<!ENTITY/i.test(xml) || /SYSTEM\s+["']/i.test(xml) || /PUBLIC\s+["']/i.test(xml))) {
      return res.status(400).json({
        error: 'SECURITY_VIOLATION',
        message: 'Disallowed XML External Entity (XXE) or DTD definition detected.'
      });
    }

    await logRequestAudit(req, 'EXPORT_DRAWIO_XML', 'Diagram', null, { title });

    res.setHeader('Content-Type', 'application/xml');
    res.setHeader('Content-Disposition', `attachment; filename="${(title || 'diagram').replace(/[^a-zA-Z0-9_-]/g, '_')}.drawio"`);
    return res.send(xml);
  } catch (err: any) {
    return res.status(500).json({ error: 'EXPORT_FAILED', message: err.message });
  }
});

// POST /export/report-markdown — Download executive compliance & architecture report
router.post('/report-markdown', authMiddleware, requireFeature('export_enabled', 'BASIC'), async (req: AuthRequest, res: Response) => {
  try {
    const { markdown, title } = req.body;
    if (!markdown) return res.status(400).json({ error: 'INVALID_INPUT', message: 'markdown is required.' });

    await logRequestAudit(req, 'EXPORT_REPORT_MD', 'Diagram', null, { title });

    res.setHeader('Content-Type', 'text/markdown');
    res.setHeader('Content-Disposition', `attachment; filename="${(title || 'audit-report').replace(/[^a-zA-Z0-9_-]/g, '_')}.md"`);
    return res.send(markdown);
  } catch (err: any) {
    return res.status(500).json({ error: 'EXPORT_FAILED', message: err.message });
  }
});

export default router;
