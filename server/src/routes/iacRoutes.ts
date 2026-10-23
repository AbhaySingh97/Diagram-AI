import { Router, Response } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware';
import { IacCompilerService } from '../services/iacCompilerService';
import { parseDrawioXmlToAst, ArchitectureGraphAST } from '../services/architectureCompilerService';
import { logRequestAudit } from '../services/auditService';
import { PlantUmlGenerator } from '../engine/generators/PlantUmlGenerator';
import { TerraformHclGenerator } from '../engine/generators/TerraformHclGenerator';
import { KubernetesManifestGenerator } from '../engine/generators/KubernetesManifestGenerator';
import { DockerComposeGenerator } from '../engine/generators/DockerComposeGenerator';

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

// POST /compile/terraform-module — Full multi-file Terraform module
router.post('/terraform-module', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ast = resolveAst(req);
    const moduleOutput = TerraformHclGenerator.generate(ast);
    await logRequestAudit(req, 'IAC_COMPILE_TF_MODULE', 'Diagram', null, { resourcesCount: moduleOutput.resourcesCount });
    return res.json({ success: true, ...moduleOutput });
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

// POST /compile/compose-spec — Full Docker Compose v3.8+ specification
router.post('/compose-spec', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ast = resolveAst(req);
    const composeOutput = DockerComposeGenerator.generate(ast);
    await logRequestAudit(req, 'IAC_COMPILE_COMPOSE_SPEC', 'Diagram', null, { servicesCount: composeOutput.servicesCount });
    return res.json({ success: true, ...composeOutput });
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

// POST /compile/k8s-bundle — Full production-grade Kubernetes resource bundle
router.post('/k8s-bundle', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ast = resolveAst(req);
    const namespace = req.body.namespace || 'production';
    const bundle = KubernetesManifestGenerator.generate(ast, namespace);
    await logRequestAudit(req, 'IAC_COMPILE_K8S_BUNDLE', 'Diagram', null, { resourcesCount: bundle.resourcesCount });
    return res.json({ success: true, ...bundle });
  } catch (err: any) {
    return res.status(400).json({ error: 'COMPILATION_FAILED', message: err.message });
  }
});

// POST /compile/plantuml — Compile diagram to C4 Model PlantUML
router.post('/plantuml', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ast = resolveAst(req);
    const pumlOutput = PlantUmlGenerator.generate(ast);
    await logRequestAudit(req, 'IAC_COMPILE_PLANTUML', 'Diagram', null, { elementsCount: pumlOutput.elementsCount });
    return res.json({ success: true, ...pumlOutput });
  } catch (err: any) {
    return res.status(400).json({ error: 'COMPILATION_FAILED', message: err.message });
  }
});

export default router;
