import assert from 'assert';
import { AABB } from '../src/engine/spatial/AABB';
import { QuadTree } from '../src/engine/spatial/QuadTree';
import { CollisionResolver, CollidableNode, CollidableContainer } from '../src/engine/spatial/CollisionResolver';
import { RoutingGrid } from '../src/engine/routing/RoutingGrid';
import { ManhattanAStarRouter } from '../src/engine/routing/ManhattanAStarRouter';
import { SugiyamaHierarchicalLayout } from '../src/engine/layout/SugiyamaHierarchicalLayout';
import { ForceDirectedLayout } from '../src/engine/layout/ForceDirectedLayout';
import { OrthogonalTreeLayout } from '../src/engine/layout/OrthogonalTreeLayout';
import { DiagramSanitizer } from '../src/engine/semantic/DiagramSanitizer';
import { ArchitectureOntology } from '../src/engine/semantic/ArchitectureOntology';
import { ArchitectureDriftEngine } from '../src/engine/semantic/ArchitectureDriftEngine';
import { TerraformHclGenerator } from '../src/engine/generators/TerraformHclGenerator';
import { KubernetesManifestGenerator } from '../src/engine/generators/KubernetesManifestGenerator';
import { DockerComposeGenerator } from '../src/engine/generators/DockerComposeGenerator';
import { PlantUmlGenerator } from '../src/engine/generators/PlantUmlGenerator';
import { LivingChaosSimulator } from '../src/engine/simulation/LivingChaosSimulator';
import { TrafficLatencySimulator } from '../src/engine/simulation/TrafficLatencySimulator';
import { CloudCostEstimator } from '../src/engine/simulation/CloudCostEstimator';
import { StrideThreatEngine } from '../src/engine/security/StrideThreatEngine';
import { ComplianceAuditEngine } from '../src/engine/security/ComplianceAuditEngine';
import { ArchitectureGraphAST } from '../src/services/architectureCompilerService';

async function runComprehensiveEngineTests() {
  console.log('====================================================');
  console.log('⚡ RUNNING DEEP ZERO-OVERLAP & ENTERPRISE ENGINE SUITE');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function test(name: string, fn: () => void | Promise<void>) {
    try {
      fn();
      console.log(`  ✅ PASSED: ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`  ❌ FAILED: ${name}`);
      console.error(`     Reason: ${err.message}`);
      failed++;
    }
  }

  // ── TEST 1: SPATIAL COLLISION RESOLVER ZERO-OVERLAP GUARANTEE ───────────────
  test('CollisionResolver: Resolves overlapping nodes and guarantees zero collision', () => {
    // 20 nodes all dumped at nearly identical coordinates (0, 0)
    const crowdedNodes: CollidableNode[] = [];
    for (let i = 0; i < 20; i++) {
      crowdedNodes.push({
        id: `node-${i}`,
        x: 100 + (i % 3) * 5,
        y: 100 + Math.floor(i / 3) * 5,
        width: 160,
        height: 70
      });
    }

    const containers: CollidableContainer[] = [
      { id: 'cont-1', x: 80, y: 80, width: 300, height: 200, childrenIds: ['node-0', 'node-1', 'node-2'] }
    ];

    const result = CollisionResolver.resolve(crowdedNodes, containers, {
      minNodeSeparation: 30,
      maxIterations: 80
    });

    // Verify no two nodes overlap
    let overlaps = 0;
    for (let i = 0; i < result.nodes.length; i++) {
      for (let j = i + 1; j < result.nodes.length; j++) {
        const a = result.nodes[i];
        const b = result.nodes[j];
        const aabbA = new AABB(a.x, a.y, a.width, a.height);
        const aabbB = new AABB(b.x, b.y, b.width, b.height);
        if (aabbA.intersects(aabbB)) {
          overlaps++;
        }
      }
    }

    assert.strictEqual(overlaps, 0, `Expected 0 overlaps, found ${overlaps}`);
    assert.ok(result.iterationsRun > 0);
  });

  // ── TEST 2: OBSTACLE-AVOIDING MANHATTAN A* ROUTING ─────────────────────────
  test('ManhattanAStarRouter: Computes orthogonal path avoiding interior node obstacles', () => {
    const grid = new RoutingGrid(600, 400, 20);
    // Place an obstacle in the direct center between (40, 100) and (500, 100)
    grid.addObstacle(new AABB(200, 60, 160, 120), 20);

    const startTerm = grid.registerTerminal('t1', 'node-start', 'EAST', { x: 40, y: 100 });
    const endTerm = grid.registerTerminal('t2', 'node-end', 'WEST', { x: 500, y: 100 });

    const routeResult = ManhattanAStarRouter.route(grid, startTerm, endTerm);

    assert.ok(routeResult.path.length >= 3, 'Expected multi-segment orthogonal path navigating around obstacle');
    // Ensure no waypoint penetrates the obstacle core
    const obstacle = new AABB(200, 60, 160, 120);
    for (const pt of routeResult.path) {
      assert.strictEqual(obstacle.containsPoint(pt), false, 'Route must not penetrate obstacle core');
    }
  });

  // ── TEST 3: MULTI-PARADIGM LAYOUT ENGINES ─────────────────────────────────
  test('Sugiyama, ForceDirected & OrthogonalTree layouts produce valid geometries', () => {
    // 1. Sugiyama
    const sugiNodes = [
      { id: 'root', width: 180, height: 80 },
      { id: 'child-1', width: 160, height: 70 },
      { id: 'child-2', width: 160, height: 70 },
      { id: 'leaf-db', width: 170, height: 90 }
    ];
    const sugiEdges = [
      { id: 'e1', source: 'root', target: 'child-1' },
      { id: 'e2', source: 'root', target: 'child-2' },
      { id: 'e3', source: 'child-2', target: 'leaf-db' }
    ];

    const sugiResult = SugiyamaHierarchicalLayout.layout(sugiNodes, sugiEdges, { direction: 'LR' });
    assert.strictEqual(sugiResult.nodes.length, 4);
    assert.ok(sugiResult.nodes.every(n => typeof n.x === 'number' && typeof n.y === 'number'));

    // 2. ForceDirected
    const forceNodes = [
      { id: 'n1', width: 160, height: 70, x: 50, y: 50 },
      { id: 'n2', width: 160, height: 70, x: 200, y: 80 },
      { id: 'n3', width: 160, height: 70, x: 100, y: 250 }
    ];
    const forceEdges = [
      { id: 'fe1', source: 'n1', target: 'n2' },
      { id: 'fe2', source: 'n2', target: 'n3' }
    ];

    const forceResult = ForceDirectedLayout.layout(forceNodes, forceEdges, { iterations: 40 });
    assert.strictEqual(forceResult.nodes.length, 3);

    // 3. OrthogonalTree
    const treeNodes = [
      { id: 'root', label: 'Root Controller', width: 180, height: 80, childrenIds: ['c1', 'c2'] },
      { id: 'c1', label: 'Auth Service', width: 160, height: 70, childrenIds: [] },
      { id: 'c2', label: 'Payment Service', width: 160, height: 70, childrenIds: ['db'] },
      { id: 'db', label: 'Postgres DB', width: 170, height: 90, childrenIds: [] }
    ];

    const treeResult = OrthogonalTreeLayout.layout(treeNodes, 'root');
    assert.strictEqual(treeResult.nodes.length, 4);
    assert.ok(treeResult.edges.every(e => e.waypoints.length >= 2));
  });

  // ── TEST 4: COMPREHENSIVE GENERATORS (TERRAFORM, K8S, DOCKER, PUML) ───────
  test('Generators Suite: Synthesizes valid Terraform, K8s, Docker Compose and PlantUML', () => {
    const testAst: ArchitectureGraphAST = {
      title: 'Enterprise Payment Platform',
      nodes: [
        { id: 'gw', label: 'API Gateway', category: 'gateway' },
        { id: 'pay-svc', label: 'Payment Service', category: 'service', technology: 'golang:1.22' },
        { id: 'pay-db', label: 'Payment DB', category: 'database', technology: 'postgres:15-alpine' },
        { id: 'cache', label: 'Session Cache', category: 'cache', technology: 'redis:7-alpine' }
      ],
      edges: [
        { id: 'e1', source: 'gw', target: 'pay-svc', protocol: 'https', isEncrypted: true },
        { id: 'e2', source: 'pay-svc', target: 'pay-db', protocol: 'sql', isEncrypted: true },
        { id: 'e3', source: 'pay-svc', target: 'cache', protocol: 'redis', isEncrypted: true }
      ]
    };

    // 1. Terraform
    const tf = TerraformHclGenerator.generate(testAst);
    assert.ok(tf.mainTf.includes('resource "aws_vpc" "main"'));
    assert.ok(tf.providersTf.includes('provider "aws"'));
    assert.ok(tf.variablesTf.includes('variable "aws_region"'));
    assert.ok(tf.resourcesCount >= 4);

    // 2. Kubernetes
    const k8s = KubernetesManifestGenerator.generate(testAst, 'payments');
    assert.ok(k8s.yaml.includes('kind: Namespace'));
    assert.ok(k8s.yaml.includes('kind: Deployment'));
    assert.ok(k8s.yaml.includes('kind: StatefulSet'));
    assert.ok(k8s.yaml.includes('kind: NetworkPolicy'));
    assert.ok(k8s.resourcesCount >= 6);

    // 3. Docker Compose
    const compose = DockerComposeGenerator.generate(testAst);
    assert.ok(compose.yaml.includes('version: "3.8"'));
    assert.ok(compose.yaml.includes('postgres:15-alpine'));
    assert.ok(compose.yaml.includes('healthcheck:'));
    assert.ok(compose.servicesCount >= 3);

    // 4. PlantUML C4
    const puml = PlantUmlGenerator.generate(testAst);
    assert.ok(puml.puml.includes('@startuml'));
    assert.ok(puml.puml.includes('!include <C4/C4_Container>'));
    assert.ok(puml.puml.includes('ContainerDb'));
    assert.ok(puml.relationshipsCount === 3);
  });

  // ── TEST 5: LIVING CHAOS SIMULATOR ─────────────────────────────────────────
  test('LivingChaosSimulator: Evaluates graph percolation and cascading blast radius', () => {
    const starAst: ArchitectureGraphAST = {
      nodes: [
        { id: 'cli', label: 'Web Browser', category: 'client' },
        { id: 'gw', label: 'Central Proxy', category: 'gateway' },
        { id: 's1', label: 'Service A', category: 'service' },
        { id: 's2', label: 'Service B', category: 'service' }
      ],
      edges: [
        { id: 'e1', source: 'cli', target: 'gw' },
        { id: 'e2', source: 'gw', target: 's1' },
        { id: 'e3', source: 'gw', target: 's2' }
      ]
    };

    const chaos = LivingChaosSimulator.simulate(starAst);
    assert.ok(chaos.articulationPoints.includes('gw'), 'Central gateway must be identified as articulation point');
    assert.ok(chaos.failureScenarios.some(s => s.failedNodeId === 'gw' && s.severity === 'CRITICAL'));
    assert.ok(chaos.resilienceScore < 100);
  });

  // ── TEST 6: TRAFFIC LATENCY SIMULATOR ──────────────────────────────────────
  test('TrafficLatencySimulator: Computes M/M/c queueing theory latencies and P99 metrics', () => {
    const flowAst: ArchitectureGraphAST = {
      nodes: [
        { id: 'user', label: 'Mobile Client', category: 'client' },
        { id: 'ingress', label: 'Ingress Controller', category: 'gateway' },
        { id: 'core', label: 'Core Processor', category: 'service' }
      ],
      edges: [
        { id: 'e1', source: 'user', target: 'ingress', trafficWeight: 1.0 },
        { id: 'e2', source: 'ingress', target: 'core', trafficWeight: 1.0 }
      ]
    };

    const traffic = TrafficLatencySimulator.simulate(flowAst, 3000);
    assert.strictEqual(traffic.routes.length, 2);
    assert.ok(traffic.routes.every(r => r.p50Ms > 0 && r.p99Ms > r.p50Ms));
    assert.ok(traffic.endToEndFlows.length > 0);
  });

  // ── TEST 7: CLOUD COST ESTIMATOR ───────────────────────────────────────────
  test('CloudCostEstimator: Granular multi-cloud itemized pricing and optimization tips', () => {
    const cloudAst: ArchitectureGraphAST = {
      nodes: [
        { id: 'alb', label: 'Public ALB', category: 'gateway', cloudProvider: 'aws' },
        { id: 'app', label: 'ECS Microservice', category: 'service', cloudProvider: 'aws' },
        { id: 'db', label: 'Aurora Cluster', category: 'database', cloudProvider: 'aws' }
      ],
      edges: [
        { id: 'e1', source: 'alb', target: 'app' },
        { id: 'e2', source: 'app', target: 'db' }
      ]
    };

    const cost = CloudCostEstimator.estimate(cloudAst, 'aws');
    assert.ok(cost.totalMonthlyCostUsd > 200, 'Monthly estimate should include DB, Compute and ALB');
    assert.ok(cost.itemizedCosts.length >= 3);
    assert.ok(cost.optimizations.length > 0);
  });

  // ── TEST 8: STRIDE SECURITY & COMPLIANCE ENGINES ───────────────────────────
  test('StrideThreatEngine & ComplianceAuditEngine: Audits trust boundaries and regulatory scorecards', () => {
    const insecureAst: ArchitectureGraphAST = {
      nodes: [
        { id: 'cli', label: 'Anonymous Client', category: 'client' },
        { id: 'db', label: 'Direct Database', category: 'database' }
      ],
      edges: [
        { id: 'e1', source: 'cli', target: 'db', protocol: 'http', isEncrypted: false }
      ]
    };

    const stride = StrideThreatEngine.analyze(insecureAst);
    assert.strictEqual(stride.overallRiskLevel, 'CRITICAL');
    assert.ok(stride.threats.some(t => t.category === 'Elevation of Privilege'));
    assert.ok(stride.threats.some(t => t.category === 'Tampering'));

    const compliance = ComplianceAuditEngine.audit(insecureAst);
    assert.strictEqual(compliance.soc2.status, 'FAILED');
    assert.strictEqual(compliance.hipaa.status, 'FAILED');
    assert.strictEqual(compliance.pciDss.status, 'FAILED');
    assert.ok(compliance.markdownAuditReport.includes('Enterprise Architecture Security & Compliance'));
  });

  // ── TEST 9: ARCHITECTURE DRIFT DETECTION ───────────────────────────────────
  test('ArchitectureDriftEngine: Invariant checking and security downgrade detection', () => {
    const baseAst: ArchitectureGraphAST = {
      nodes: [
        { id: 's1', label: 'Catalog Service', category: 'service' }
      ],
      edges: []
    };

    const currAst: ArchitectureGraphAST = {
      nodes: [
        { id: 's1', label: 'Catalog Service', category: 'service' },
        { id: 's2', label: 'New Analytics', category: 'service' }
      ],
      edges: [
        { id: 'e1', source: 's1', target: 's2', protocol: 'http', isEncrypted: false }
      ]
    };

    const drift = ArchitectureDriftEngine.compare(baseAst, currAst);
    assert.strictEqual(drift.hasDrift, true);
    assert.strictEqual(drift.nodeDiffs.length, 1);
    assert.ok(drift.markdownPrComment.includes('Catalog Service'));
  });

  console.log('\n====================================================');
  console.log(`📊 FINAL SUITE SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================\n');

  if (failed > 0) process.exit(1);
}

runComprehensiveEngineTests().catch(console.error);
