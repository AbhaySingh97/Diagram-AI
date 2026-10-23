import { Router, Response } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware';
import { IacCompilerService } from '../services/iacCompilerService';
import { parseDrawioXmlToAst, ArchitectureGraphAST } from '../services/architectureCompilerService';
import { logRequestAudit } from '../services/auditService';

const router = Router();

function resolveAst(req: AuthRequest): ArchitectureGraphAST {
  const { ast, xml } = req.body;
  if (ast && Array.isArray(ast.nodes)) return ast;
  if (xml && typeof xml === 'string') return parseDrawioXmlToAst(xml);
  throw new Error('Valid Architecture AST or Draw.io XML must be provided.');
}

// POST /compile/terraform — Compile diagram to production Terraform HCL
router.post('/terraform', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ast = resolveAst(req);
    const result = IacCompilerService.compileToTerraform(ast);
    await logRequestAudit(req, 'IAC_COMPILE_TERRAFORM', 'Diagram', null, { resourcesCount: result.generatedResourcesCount });
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(400).json({ error: 'COMPILATION_FAILED', message: err.message });
  }
});

// POST /compile/docker-compose — Compile diagram to Docker Compose
router.post('/docker-compose', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ast = resolveAst(req);
    const result = IacCompilerService.compileToDockerCompose(ast);
    await logRequestAudit(req, 'IAC_COMPILE_DOCKER', 'Diagram', null, { servicesCount: result.generatedResourcesCount });
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(400).json({ error: 'COMPILATION_FAILED', message: err.message });
  }
});

// POST /compile/kubernetes — Compile diagram to Kubernetes Manifests
router.post('/kubernetes', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ast = resolveAst(req);
    const result = IacCompilerService.compileToKubernetes(ast);
    await logRequestAudit(req, 'IAC_COMPILE_K8S', 'Diagram', null, { manifestsCount: result.generatedResourcesCount });
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(400).json({ error: 'COMPILATION_FAILED', message: err.message });
  }
});

export default router;
