import { Router, Response } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware';
import { requireFeature } from '../middleware/entitlementMiddleware';
import { ProjectService } from '../services/projectService';
import { logRequestAudit } from '../services/auditService';

const router = Router();

// ── Project Endpoints ──────────────────────────────────────────────────────────

// GET /project — List all user projects
router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const projects = await ProjectService.listProjects(req.user!.id, req.query.teamId as string);
    return res.json({ projects });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// POST /project — Create a project
router.post('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { name, description, visibility, teamId } = req.body;
    if (!name) return res.status(400).json({ error: 'INVALID_INPUT', message: 'Project name is required.' });

    const project = await ProjectService.createProject(req.user!.id, {
      name,
      description,
      visibility,
      teamId
    });

    await logRequestAudit(req, 'PROJECT_CREATE', 'Project', project.id);
    return res.status(201).json({ project });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// GET /project/:id — Get project details with diagrams
router.get('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const project = await ProjectService.getProject(req.params.id, req.user!.id);
    return res.json({ project });
  } catch (err: any) {
    return res.status(404).json({ error: 'NOT_FOUND', message: err.message });
  }
});

// PUT /project/:id — Update project
router.put('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const project = await ProjectService.updateProject(req.params.id, req.user!.id, req.body);
    await logRequestAudit(req, 'PROJECT_UPDATE', 'Project', project.id);
    return res.json({ project });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// DELETE /project/:id — Delete project
router.delete('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await ProjectService.deleteProject(req.params.id, req.user!.id);
    await logRequestAudit(req, 'PROJECT_DELETE', 'Project', req.params.id);
    return res.json({ success: true, message: 'Project deleted successfully.' });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// ── Diagram Endpoints ──────────────────────────────────────────────────────────

// POST /project/:id/diagrams — Create new diagram in project
router.post('/:id/diagrams', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { title, description, currentXml, graphAst, canvasMode, thumbnail } = req.body;
    if (!title || !currentXml) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'Title and currentXml are required.' });
    }

    const diagram = await ProjectService.createDiagram(req.user!.id, {
      projectId: req.params.id,
      title,
      description,
      currentXml,
      graphAst,
      canvasMode,
      thumbnail
    });

    await logRequestAudit(req, 'DIAGRAM_CREATE', 'Diagram', diagram.id);
    return res.status(201).json({ diagram });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// GET /project/diagram/:diagramId — Get diagram by ID
router.get('/diagram/:diagramId', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const diagram = await ProjectService.getDiagram(req.params.diagramId, req.user!.id);
    return res.json({ diagram });
  } catch (err: any) {
    return res.status(404).json({ error: 'NOT_FOUND', message: err.message });
  }
});

// PUT /project/diagram/:diagramId — Update diagram (auto creates version snapshot)
router.put('/diagram/:diagramId', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const diagram = await ProjectService.updateDiagram(req.params.diagramId, req.user!.id, req.body);
    await logRequestAudit(req, 'DIAGRAM_UPDATE', 'Diagram', diagram.id);
    return res.json({ diagram });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// DELETE /project/diagram/:diagramId — Delete diagram
router.delete('/diagram/:diagramId', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await ProjectService.deleteDiagram(req.params.diagramId, req.user!.id);
    await logRequestAudit(req, 'DIAGRAM_DELETE', 'Diagram', req.params.diagramId);
    return res.json({ success: true, message: 'Diagram deleted successfully.' });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// ── Versioning & Rollback ─────────────────────────────────────────────────────

// GET /project/diagram/:diagramId/versions — List version history
router.get('/diagram/:diagramId/versions', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const versions = await ProjectService.listVersions(req.params.diagramId, req.user!.id);
    return res.json({ versions });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// POST /project/diagram/:diagramId/rollback — Rollback diagram to specific version
router.post('/diagram/:diagramId/rollback', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { versionNum } = req.body;
    if (!versionNum) return res.status(400).json({ error: 'INVALID_INPUT', message: 'versionNum is required.' });

    const diagram = await ProjectService.rollbackToVersion(req.params.diagramId, Number(versionNum), req.user!.id);
    await logRequestAudit(req, 'DIAGRAM_ROLLBACK', 'Diagram', diagram.id, { versionNum });
    return res.json({ diagram, message: `Successfully rolled back to version ${versionNum}.` });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// POST /project/diagram/:diagramId/fork — Fork diagram to target project
router.post('/diagram/:diagramId/fork', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { targetProjectId, newTitle } = req.body;
    if (!targetProjectId) return res.status(400).json({ error: 'INVALID_INPUT', message: 'targetProjectId is required.' });

    const forked = await ProjectService.forkDiagram(req.params.diagramId, req.user!.id, targetProjectId, newTitle);
    await logRequestAudit(req, 'DIAGRAM_FORK', 'Diagram', forked.id);
    return res.status(201).json({ diagram: forked });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// ── Entitlement Gated Features ────────────────────────────────────────────────

// POST /project/import — Blocked on Free Trial (HTTP 403)
router.post('/import', authMiddleware, requireFeature('import_enabled', 'BASIC'), async (req: AuthRequest, res: Response) => {
  await logRequestAudit(req, 'DIAGRAM_IMPORT', 'Project');
  return res.json({
    success: true,
    message: 'Project import authorized and processed successfully.'
  });
});

// POST /project/export — Blocked on Free Trial (HTTP 403)
router.post('/export', authMiddleware, requireFeature('export_enabled', 'BASIC'), async (req: AuthRequest, res: Response) => {
  await logRequestAudit(req, 'DIAGRAM_EXPORT', 'Project');
  return res.json({
    success: true,
    message: 'Project export authorized and processed successfully.'
  });
});

// POST /project/open-drawio — Blocked on Free Trial (HTTP 403)
router.post('/open-drawio', authMiddleware, requireFeature('drawio_enabled', 'BASIC'), async (req: AuthRequest, res: Response) => {
  return res.json({
    success: true,
    message: 'Draw.io generation authorized and processed successfully.'
  });
});

export default router;
