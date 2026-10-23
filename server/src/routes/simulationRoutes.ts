import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware';
import { SimulationService } from '../services/simulationService';
import { parseDrawioXmlToAst, ArchitectureGraphAST } from '../services/architectureCompilerService';
import { logRequestAudit } from '../services/auditService';
import { LivingChaosSimulator } from '../engine/simulation/LivingChaosSimulator';
import { TrafficLatencySimulator } from '../engine/simulation/TrafficLatencySimulator';
import { CloudCostEstimator } from '../engine/simulation/CloudCostEstimator';

const router = Router();
const prisma = new PrismaClient();

function resolveAst(req: AuthRequest): ArchitectureGraphAST {
  const { ast, xml } = req.body;
  if (ast && Array.isArray(ast.nodes)) return ast;
  if (xml && typeof xml === 'string') return parseDrawioXmlToAst(xml);
  throw new Error('Valid Architecture AST or Draw.io XML must be provided.');
}

// POST /simulate/spof — Analyze Single Points of Failure, cut-vertices & blast radius
router.post('/spof', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ast = resolveAst(req);
    const report = SimulationService.analyzeArchitecture(ast);

    // Save simulation record in DB
    const simRecord = await prisma.simulationRecord.create({
      data: {
        userId: req.user!.id,
        diagramId: req.body.diagramId || null,
        spofNodesCount: report.bottlenecks.filter(b => b.riskLevel === 'CRITICAL').length,
        blastRadiusAvg: report.bottlenecks.reduce((sum, b) => sum + b.blastRadiusPercentage, 0) / (report.bottlenecks.length || 1),
        criticalCutPoints: JSON.stringify(report.articulationPoints),
        estimatedMonthlyCost: report.estimatedMonthlyCostUsd,
        costBreakdownJson: JSON.stringify(report.costBreakdown)
      }
    });

    await logRequestAudit(req, 'SIMULATION_SPOF', 'SimulationRecord', simRecord.id, {
      spofCount: report.bottlenecks.length,
      resilienceScore: report.overallResilienceScore
    });

    return res.json({
      success: true,
      simulationId: simRecord.id,
      report
    });
  } catch (err: any) {
    console.error('[SimulationRoutes] Error:', err);
    return res.status(500).json({ error: 'SIMULATION_FAILED', message: err.message });
  }
});

// POST /simulate/chaos — Full graph percolation & cascading failure simulation
router.post('/chaos', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ast = resolveAst(req);
    const chaosResult = LivingChaosSimulator.simulate(ast);
    await logRequestAudit(req, 'SIMULATION_CHAOS', 'Diagram', null, { resilienceScore: chaosResult.resilienceScore });
    return res.json({ success: true, chaosResult });
  } catch (err: any) {
    return res.status(400).json({ error: 'CHAOS_SIMULATION_FAILED', message: err.message });
  }
});

// POST /simulate/traffic — Queueing theory latency (P50, P90, P99) & animated particle trajectories
router.post('/traffic', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ast = resolveAst(req);
    const baseQps = typeof req.body.qps === 'number' ? req.body.qps : 2500;
    const trafficResult = TrafficLatencySimulator.simulate(ast, baseQps);
    return res.json({ success: true, trafficResult });
  } catch (err: any) {
    return res.status(400).json({ error: 'TRAFFIC_SIMULATION_FAILED', message: err.message });
  }
});

// POST /simulate/cloud-cost — Multi-cloud granular itemized billing estimation
router.post('/cloud-cost', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ast = resolveAst(req);
    const provider = (req.body.provider || 'aws') as 'aws' | 'gcp' | 'azure';
    const costResult = CloudCostEstimator.estimate(ast, provider);
    return res.json({ success: true, costResult });
  } catch (err: any) {
    return res.status(400).json({ error: 'CLOUD_COST_ESTIMATION_FAILED', message: err.message });
  }
});

// POST /simulate/cost — Real-time cloud cost estimation (legacy alias)
router.post('/cost', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ast = resolveAst(req);
    const report = SimulationService.analyzeArchitecture(ast);

    return res.json({
      success: true,
      estimatedMonthlyCostUsd: report.estimatedMonthlyCostUsd,
      costBreakdown: report.costBreakdown
    });
  } catch (err: any) {
    return res.status(400).json({ error: 'COST_ESTIMATION_FAILED', message: err.message });
  }
});

export default router;
