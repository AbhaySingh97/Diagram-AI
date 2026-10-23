import assert from 'assert';
import { CodebaseIngestionService } from '../src/services/codebaseIngestionService';
import { layoutArchitectureGraph, convertAstToDrawioXml, parseDrawioXmlToAst, ArchitectureGraphAST } from '../src/services/architectureCompilerService';
import { SimulationService } from '../src/services/simulationService';
import { ThreatModelingService } from '../src/services/threatModelingService';
import { IacCompilerService } from '../src/services/iacCompilerService';

async function runEnterpriseTests() {
  console.log('----------------------------------------------------');
  console.log('🚀 RUNNING ENTERPRISE ARCHITECTURE ENGINE TEST SUITE');
  console.log('----------------------------------------------------\n');

  let passed = 0;
  let failed = 0;

  async function test(name: string, fn: () => Promise<void> | void) {
    try {
      await fn();
      console.log(`  ✅ PASSED: ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`  ❌ FAILED: ${name}`);
      console.error(`     Reason: ${err.message}`);
      failed++;
    }
  }

  // ── TEST 1: DOCKER COMPOSE INGESTION ───────────────────────────────────────
  await test('Multi-Format Codebase Ingestion: Docker Compose parsing & graph extraction', async () => {
    const dockerYaml = `
version: "3.8"
services:
  web-app:
    image: node:20-alpine
    ports:
      - "3000:3000"
    depends_on:
      - backend-api
  backend-api:
    image: golang:1.22
    ports:
      - "8080:8080"
    depends_on:
      - postgres-db
      - redis-cache
  postgres-db:
    image: postgres:15-alpine
  redis-cache:
    image: redis:7-alpine
`;
    const result = await CodebaseIngestionService.ingestFile(dockerYaml, 'docker-compose', 'docker-compose.yml');
    assert.strictEqual(result.nodesCount, 4);
    assert.strictEqual(result.routesCount, 3);
    assert.ok(result.xml.includes('web-app'));
    assert.ok(result.xml.includes('postgres-db'));
  });

  // ── TEST 2: TERRAFORM HCL INGESTION ────────────────────────────────────────
  await test('Multi-Format Codebase Ingestion: Terraform HCL parsing & cloud resources', async () => {
    const tfCode = `
resource "aws_lb" "main_alb" {
  name = "main-alb"
}
resource "aws_db_instance" "app_db" {
  instance_class = "db.t4g.medium"
}
resource "aws_s3_bucket" "assets_store" {
  bucket = "prod-assets"
}
`;
    const result = await CodebaseIngestionService.ingestFile(tfCode, 'terraform', 'main.tf');
    assert.strictEqual(result.nodesCount, 3);
    assert.ok(result.ast.nodes.some(n => n.category === 'gateway'));
    assert.ok(result.ast.nodes.some(n => n.category === 'database'));
    assert.ok(result.ast.nodes.some(n => n.category === 'storage'));
  });

  // ── TEST 3: PRISMA SCHEMA INGESTION ────────────────────────────────────────
  await test('Multi-Format Codebase Ingestion: Prisma schema parsing & relational edges', async () => {
    const prismaSchema = `
model User {
  id    String @id
  posts Post[]
}
model Post {
  id       String @id
  authorId String
  author   User   @relation(fields: [authorId], references: [id])
}
`;
    const result = await CodebaseIngestionService.ingestFile(prismaSchema, 'prisma', 'schema.prisma');
    assert.strictEqual(result.nodesCount, 2);
    assert.strictEqual(result.routesCount, 1);
  });

  // ── TEST 4: SERVER-SIDE ELK LAYOUT & BIDIRECTIONAL DRAW.IO XML ──────────────
  await test('ELK Layout Engine: Computes orthogonal Manhattan routing and Draw.io roundtrip', async () => {
    const testAst: ArchitectureGraphAST = {
      title: 'Microservices System',
      nodes: [
        { id: 'client-1', label: 'Web Client', category: 'client' },
        { id: 'gw-1', label: 'API Gateway', category: 'gateway' },
        { id: 'svc-1', label: 'Orders Service', category: 'service' },
        { id: 'db-1', label: 'Orders DB', category: 'database' }
      ],
      edges: [
        { id: 'e1', source: 'client-1', target: 'gw-1', label: 'HTTPS', isEncrypted: true },
        { id: 'e2', source: 'gw-1', target: 'svc-1', label: 'gRPC', isEncrypted: true },
        { id: 'e3', source: 'svc-1', target: 'db-1', label: 'SQL', isEncrypted: true }
      ]
    };

    const layouted = await layoutArchitectureGraph(testAst);
    assert.ok(layouted.nodes.every(n => typeof n.x === 'number' && typeof n.y === 'number'));

    const xml = convertAstToDrawioXml(layouted);
    assert.ok(xml.includes('<mxfile'));
    assert.ok(xml.includes('Orders Service'));

    const roundtripAst = parseDrawioXmlToAst(xml);
    assert.strictEqual(roundtripAst.nodes.length, 4);
    assert.strictEqual(roundtripAst.edges.length, 3);
  });

  // ── TEST 5: TARJAN SPOF SIMULATOR & BLAST RADIUS ────────────────────────────
  await test('Living Architecture Simulator: Tarjan cut-vertices, SPOF detection & cloud cost', () => {
    // Star topology around 'gw-1': client -> gw-1 -> svc-1, svc-2, svc-3
    const testAst: ArchitectureGraphAST = {
      nodes: [
        { id: 'client-1', label: 'Mobile App', category: 'client' },
        { id: 'gw-1', label: 'Single Gateway', category: 'gateway' },
        { id: 'svc-auth', label: 'Auth Service', category: 'service' },
        { id: 'svc-cart', label: 'Cart Service', category: 'service' },
        { id: 'db-main', label: 'PostgreSQL DB', category: 'database' }
      ],
      edges: [
        { id: 'e1', source: 'client-1', target: 'gw-1' },
        { id: 'e2', source: 'gw-1', target: 'svc-auth' },
        { id: 'e3', source: 'gw-1', target: 'svc-cart' },
        { id: 'e4', source: 'svc-cart', target: 'db-main' }
      ]
    };

    const report = SimulationService.analyzeArchitecture(testAst);
    assert.ok(report.articulationPoints.includes('gw-1'), "Gateway must be identified as an articulation point (SPOF)");
    assert.ok(report.estimatedMonthlyCostUsd > 0);
    assert.ok(report.bottlenecks.length > 0);

    const gwBottleneck = report.bottlenecks.find(b => b.nodeId === 'gw-1');
    assert.ok(gwBottleneck && gwBottleneck.blastRadiusCount >= 3);
  });

  // ── TEST 6: AUTOMATED STRIDE THREAT AUDIT & COMPLIANCE ─────────────────────
  await test('Automated STRIDE Threat Modeling: Identifies critical vulnerabilities & scorecards', () => {
    const insecureAst: ArchitectureGraphAST = {
      nodes: [
        { id: 'client-1', label: 'Untrusted Browser', category: 'client' },
        { id: 'db-direct', label: 'Production Database', category: 'database' }
      ],
      edges: [
        // Vulnerability: Direct client connection to database over cleartext!
        { id: 'e-bad', source: 'client-1', target: 'db-direct', label: 'HTTP Direct', isEncrypted: false }
      ]
    };

    const audit = ThreatModelingService.runAudit(insecureAst);
    assert.ok(audit.criticalCount >= 1, "Direct Client to Database must trigger CRITICAL Elevation of Privilege");
    assert.ok(audit.markdownReport.includes('Direct Client-to-DATABASE Exposure'));
    assert.ok(audit.overallComplianceScore < 70);
  });

  // ── TEST 7: BI-DIRECTIONAL IAC COMPILER ────────────────────────────────────
  await test('Bi-Directional IaC Compiler: Generates valid Terraform, Docker Compose & K8s', () => {
    const testAst: ArchitectureGraphAST = {
      nodes: [
        { id: 'web-gw', label: 'API Gateway', category: 'gateway' },
        { id: 'core-svc', label: 'Core Microservice', category: 'service', technology: 'node:20-alpine' },
        { id: 'main-db', label: 'Postgres DB', category: 'database' }
      ],
      edges: [
        { id: 'e1', source: 'web-gw', target: 'core-svc' },
        { id: 'e2', source: 'core-svc', target: 'main-db' }
      ]
    };

    const tf = IacCompilerService.compileToTerraform(testAst);
    assert.ok(tf.code.includes('resource "aws_vpc" "main"'));
    assert.ok(tf.code.includes('resource "aws_db_instance"'));

    const compose = IacCompilerService.compileToDockerCompose(testAst);
    assert.ok(compose.code.includes('services:'));
    assert.ok(compose.code.includes('postgres:15-alpine'));

    const k8s = IacCompilerService.compileToKubernetes(testAst);
    assert.ok(k8s.code.includes('kind: Deployment'));
    assert.ok(k8s.code.includes('kind: Service'));
  });

  // ── TEST 8: LIVE ARCHITECTURE DRIFT DETECTION ──────────────────────────────
  await test('Architecture Drift Detection: Accurately identifies added/removed components for PR review', () => {
    const baseline: ArchitectureGraphAST = {
      nodes: [
        { id: 'srv-auth', label: 'Auth Service', category: 'service' },
        { id: 'srv-db', label: 'Postgres DB', category: 'database' }
      ],
      edges: [
        { id: 'e1', source: 'srv-auth', target: 'srv-db' }
      ]
    };

    const current: ArchitectureGraphAST = {
      nodes: [
        { id: 'srv-auth', label: 'Auth Service', category: 'service' },
        { id: 'srv-redis', label: 'Redis Cache', category: 'cache' },
        { id: 'srv-db', label: 'Postgres DB', category: 'database' }
      ],
      edges: [
        { id: 'e1', source: 'srv-auth', target: 'srv-redis' },
        { id: 'e2', source: 'srv-redis', target: 'srv-db' }
      ]
    };

    const drift = CodebaseIngestionService.detectArchitectureDrift(baseline, current);
    assert.strictEqual(drift.hasDrift, true);
    assert.strictEqual(drift.addedNodes.length, 1);
    assert.strictEqual(drift.addedNodes[0].id, 'srv-redis');
    assert.ok(drift.prReviewComment.includes('Redis Cache'));
  });

  console.log('\n----------------------------------------------------');
  console.log(`📊 TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('----------------------------------------------------\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runEnterpriseTests().catch(console.error);
