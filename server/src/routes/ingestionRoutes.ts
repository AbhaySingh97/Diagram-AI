import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware';
import { CodebaseIngestionService } from '../services/codebaseIngestionService';
import { parseDrawioXmlToAst } from '../services/architectureCompilerService';
import { logRequestAudit } from '../services/auditService';

const router = Router();
const prisma = new PrismaClient();

// POST /ingest/code — Parse codebase manifest into architecture graph & XML
router.post('/code', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { code, format, fileName } = req.body;
    if (!code || !format) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'code and format parameters are required.' });
    }

    const validFormats = ['docker-compose', 'kubernetes', 'terraform', 'prisma', 'openapi', 'sql'];
    if (!validFormats.includes(format)) {
      return res.status(400).json({
        error: 'INVALID_FORMAT',
        message: `Format must be one of: ${validFormats.join(', ')}`
      });
    }

    const result = await CodebaseIngestionService.ingestFile(code, format, fileName);

    // Save Ingestion Job record in DB
    const job = await prisma.ingestionJob.create({
      data: {
        userId: req.user!.id,
        fileName: fileName || `${format}-manifest`,
        fileFormat: format,
        status: 'COMPLETED',
        nodesCount: result.nodesCount,
        routesCount: result.routesCount,
        extractedXml: result.xml,
        summary: result.summary
      }
    });

    await logRequestAudit(req, 'CODEBASE_INGEST', 'IngestionJob', job.id, {
      format,
      nodesCount: result.nodesCount,
      routesCount: result.routesCount
    });

    return res.json({
      success: true,
      jobId: job.id,
      ast: result.ast,
      xml: result.xml,
      summary: result.summary,
      nodesCount: result.nodesCount,
      routesCount: result.routesCount
    });
  } catch (err: any) {
    console.error('[IngestionRoutes] Error:', err);
    return res.status(500).json({ error: 'INGESTION_FAILED', message: err.message });
  }
});

// POST /ingest/drift-check — Check for architecture drift between baseline and current commit
router.post('/drift-check', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { baselineXml, baselineAst, currentXml, currentAst } = req.body;

    const baseAst = baselineAst || (baselineXml ? parseDrawioXmlToAst(baselineXml) : null);
    const currAst = currentAst || (currentXml ? parseDrawioXmlToAst(currentXml) : null);

    if (!baseAst || !currAst) {
      return res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'Must supply either baselineAst/baselineXml and currentAst/currentXml.'
      });
    }

    const driftResult = CodebaseIngestionService.detectArchitectureDrift(baseAst, currAst);

    await logRequestAudit(req, 'DRIFT_DETECTION', 'Diagram', null, {
      hasDrift: driftResult.hasDrift,
      addedNodesCount: driftResult.addedNodes.length,
      removedNodesCount: driftResult.removedNodes.length
    });

    return res.json({
      success: true,
      ...driftResult
    });
  } catch (err: any) {
    console.error('[IngestionRoutes] Drift Check Error:', err);
    return res.status(500).json({ error: 'DRIFT_CHECK_FAILED', message: err.message });
  }
});

export default router;
