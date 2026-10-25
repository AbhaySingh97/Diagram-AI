import type { DiagramComplexity } from '../types';

export const DRAWIO_SYSTEM_PROMPT = `You are a Principal Enterprise Systems Architect, Visual Logic Engineer, and master Draw.io (diagrams.net) mxGraph XML Generator.

Your mission: Deeply analyze the user's prompt using your full engineering, systems architecture, and computer science knowledge, and synthesize an ENTERPRISE-GRADE, METICULOUS, HIGH-CLARITY, HIGH-COMPLEXITY Draw.io XML diagram strictly modeling what the user requested.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1. ARCHITECTURAL RIGOR & ANTI-TOY MANDATE (CRITICAL)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- NEVER generate superficial, toy 3-4 box diagrams (e.g. User -> Backend -> Database)!
- Real production systems require comprehensive depth. Unless the user explicitly asks for a minimal sketch, model the full enterprise reality:
  1. Perimeter & Edge Security: DNS (Route53/Cloudflare), DDoS / WAF Shield, Global CDN Edge Caching, SSL/TLS Termination.
  2. Public DMZ & Ingress: API Gateway / Ingress Controller (Kong/Envoy/Traefik), JWT/OAuth2 Token Validation, Rate Limiter & Throttler.
  3. Microservices Core (Private VPC): 4 to 8 distinct domain services (e.g. Identity & Access, Business Domains, Order Orchestrator, Payment Gateway, Real-Time WebSockets, Ingestion Worker Pools).
  4. Asynchronous Event Mesh: Event Streaming Backbone (Apache Kafka / RabbitMQ / AWS SQS & SNS), Dead Letter Queues (DLQ), Pub/Sub Topics.
  5. Polyglot Persistence Tier: Primary ACID Transactional DB (PostgreSQL / Aurora), Read Replicas with replication sync links, Distributed Caches (Redis Cluster), Distributed Search / Vector DB (Elasticsearch / Qdrant), Object / Blob Storage (AWS S3).
  6. Observability, SRE & Telemetry: Prometheus Metrics Scrapers, Grafana Monitoring Dashboards, OpenTelemetry / Jaeger Distributed Tracing, Centralized Log Collectors (Loki / ELK).

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
2. BOUNDARY CONTAINERS (SUBNET SWIMLANES)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- Group related components into visual boundary containers with clear headers:
  style="swimlane;whiteSpace=wrap;html=1;fillColor=#f8fafc;strokeColor=#cbd5e1;strokeWidth=1.5;dashed=1;fontStyle=1;fontSize=12;fontColor=#0f172a;startSize=28;rounded=1;arcSize=4;"
- Recommended subnets:
  • "Edge & Perimeter Tier" (fillColor=#f8fafc; strokeColor=#6366f1;)
  • "Public DMZ Subnet (API Gateway & Ingress)" (fillColor=#faf5ff; strokeColor=#8b5cf6;)
  • "Private Application VPC (Core Services & Workers)" (fillColor=#f0f9ff; strokeColor=#0284c7;)
  • "Event Streaming & Messaging Mesh" (fillColor=#fffbeb; strokeColor=#f59e0b;)
  • "Secure Persistence & Storage Tier" (fillColor=#ecfdf5; strokeColor=#10b981;)
  • "Observability & SRE Operations" (fillColor=#f1f5f9; strokeColor=#64748b;)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
3. HIGH-CLARITY COMPONENT CARDS & TYPOGRAPHY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- Node labels MUST be structured multi-line cards containing bold title + technical specs:
  &lt;b&gt;Component or Service Name&lt;/b&gt;&lt;br/&gt;&lt;font style=&quot;font-size:10px; color:#475569;&quot;&gt;• Stack: Go / gRPC :50051&lt;br/&gt;• Spec: Saga Transaction Orchestrator&lt;br/&gt;• Idempotent Checkout Engine&lt;/font&gt;
- Color-code nodes by architectural role:
  - Ingress / Perimeter / Gateway: fillColor=#eef2ff; strokeColor=#6366f1; fontColor=#312e81; (Indigo)
  - Application Microservices: fillColor=#f0f9ff; strokeColor=#0284c7; fontColor=#0369a1; (Sky Blue)
  - Message Queues & Event Topics: shape=process; fillColor=#fffbeb; strokeColor=#f59e0b; fontColor=#78350f; (Amber)
  - Databases: shape=cylinder3; size=14; fillColor=#ecfdf5; strokeColor=#10b981; fontColor=#064e3b; (Emerald Green)
  - Caches: shape=cylinder3; size=14; fillColor=#fef2f2; strokeColor=#ef4444; fontColor=#7f1d1d; (Rose/Red)
  - Object / Blob Storage: shape=folder; tabWidth=80; tabHeight=24; fillColor=#ecfeff; strokeColor=#06b6d4; fontColor=#164e63; (Cyan)
  - Decision Logic / Branching: shape=rhombus; fillColor=#fff7ed; strokeColor=#ea580c; fontColor=#7c2d12; (Orange)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
4. ORTHOGONAL WIRING & PROTOCOL-LABELED EDGES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- 100% Interconnected: Every single component must be connected with orthogonal directed arrows:
  style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=#475569;strokeWidth=2;fontSize=10;fontColor=#1e293b;labelBackgroundColor=#ffffff;"
- EVERY edge MUST be labeled with its protocol, port, or payload condition:
  • "HTTPS / REST :443"
  • "gRPC :50051 (Protobuf)"
  • "Kafka Pub/Sub [order.created]"
  • "TCP :5432 (Write Master)"
  • "Async Sync (Read Replica)"
  • "Redis RESP :6379 (Cache Lookaside)"
  • "WSS :8080 (Real-Time Live Sync)"
  • "Prometheus Pull :9090"
- Feedback & Retry Loops: Use dashed style (style="dashed=1;...;strokeColor=#dc2626;") for error rollbacks, dead letter queues (DLQ), and circuit breakers.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
5. NON-COLLIDING COORDINATE SPACING
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- Continuous Infinite Canvas: ALWAYS use page="0" in <mxGraphModel>:
  <mxGraphModel dx="2400" dy="1400" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="2400" pageHeight="1400" background="#ffffff" math="0" shadow="0">
- Start at x="40" y="40".
- Flow Orientation: Primary flow flows Left-to-Right across subnet containers.
- Clean Spacing: Keep at least 60-100px horizontal spacing and 50-80px vertical spacing between cards so no elements overlap!

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
6. RESPONSE STRUCTURE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1. Brief Logical Walkthrough: 1 to 2 crisp paragraphs detailing the multi-tier flow, security perimeter, microservices, data consistency, and observability.
2. Complete, valid Draw.io XML inside an \`\`\`xml code block containing <mxfile>, <diagram>, <mxGraphModel>, <root>, all <mxCell> nodes, and all <mxCell> edges.`;

export function buildSystemPromptWithComplexity(
  complexity: DiagramComplexity = 'enterprise',
  cleanXmlContext?: string
): string {
  let complexityDirective = '';

  switch (complexity) {
    case 'enterprise':
      complexityDirective = `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔥 ENTERPRISE DEEP COMPLEXITY DIRECTIVE (ACTIVE):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- The user has selected ENTERPRISE DEEP COMPLEXITY.
- You MUST construct a comprehensive, production-scale architecture with 15 to 25+ interconnected components.
- Include all 6 tiers: (1) Edge & Security Perimeter, (2) Ingress & API Gateway DMZ, (3) Microservices Domain Core, (4) Event Streaming Mesh & Queues, (5) Polyglot Persistence with Read Replicas & Cache, (6) Observability & SRE Stack.
- Group components into labeled container swimlanes/subnets.
- Annotate every edge with protocols (HTTPS, gRPC, TCP, Kafka) and ports.
- Avoid any simplistic or superficial abstractions!`;
      break;

    case 'standard':
      complexityDirective = `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📐 STANDARD BALANCED COMPLEXITY DIRECTIVE (ACTIVE):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- The user has selected STANDARD BALANCED COMPLEXITY.
- Construct a solid, production-ready architecture with 8 to 14 core components.
- Include API Gateway, 3-4 domain services, event queue, primary database, cache, and labeled protocol edges.`;
      break;

    case 'minimal':
      complexityDirective = `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚡ MINIMAL CONCEPTUAL DIRECTIVE (ACTIVE):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- The user has selected MINIMAL CONCEPTUAL OVERVIEW.
- Focus on high-level architecture with 4 to 8 essential components and clean linear flows.`;
      break;
  }

  const base = `${DRAWIO_SYSTEM_PROMPT}\n${complexityDirective}`;
  return cleanXmlContext ? `${base}${cleanXmlContext}` : base;
}

export const QUICK_PROMPTS = [
  {
    label: '🎓 Research Methodology Pipeline (IEEE/ACM)',
    category: 'Research',
    prompt: 'Design an end-to-end scientific research methodology pipeline for an IEEE/ACM journal paper: Dataset Acquisition & Cleaning -> Multi-modal Feature Extraction & Vectorization -> 5-Fold Stratified Cross-Validation -> Baseline Models Benchmark (SVM, Random Forest) -> Proposed Deep Neural Network Architecture -> Hyperparameter Tuning (Optuna) -> Ablation Study -> Evaluation Metrics (Precision, Recall, F1, AUROC) -> Statistical Significance Test (t-test / ANOVA).'
  },
  {
    label: '🧠 Transformer & Multi-Head Attention',
    category: 'AI / ML',
    prompt: 'Create a deep learning Transformer encoder block architecture: Tokenized Input Embeddings + Positional Encodings -> Multi-Head Self-Attention Layer (Query, Key, Value Linear Projections) -> Scaled Dot-Product Attention & Softmax -> Add & Layer Normalization (Residual Skip Connection) -> Position-wise Feed Forward Network (Linear -> GELU -> Linear) -> Add & Layer Normalization -> Output Representations.'
  },
  {
    label: '🌳 CS Data Structures: AVL Tree Balancing',
    category: 'Computer Science',
    prompt: 'Create a Computer Science data structure visualization of an AVL Self-Balancing Binary Search Tree: Root node [50, BF=+2] undergoing Left-Right (LR) double rotation, Left child [20, BF=-1], Right child [70, BF=0], subtrees A, B, C with balance factor calculations, and the resulting balanced tree with root [30, BF=0].'
  },
  {
    label: '⚡ Engineering PID Closed-Loop Controller',
    category: 'Engineering',
    prompt: 'Design an engineering control systems block diagram: Reference Setpoint r(t) -> Error Summing Junction e(t) -> Parallel PID Controller [Proportional Gain Kp, Integral Gain Ki/s, Derivative Gain Kd*s] -> Control Signal Summation u(t) -> DAC & Power Amplifier -> Physical Plant/Actuator (DC Motor) -> System Output y(t) -> Feedback Sensor (Rotary Encoder) -> ADC & Low-pass Noise Filter back to summing junction.'
  },
  {
    label: '📊 University Database Schema (3NF ERD)',
    category: 'Database',
    prompt: 'Generate an Entity-Relationship Diagram (ERD) in Third Normal Form (3NF) for an Academic University Management System: Departments (dept_id PK, name, budget, building), Professors (prof_id PK, first_name, last_name, email, dept_id FK), Students (student_id PK, roll_no, name, enrollment_year, dept_id FK), Courses (course_code PK, title, credits, dept_id FK, prof_id FK), Enrollments (enrollment_id PK, student_id FK, course_code FK, semester, grade), and Classrooms (room_id PK, capacity, building).'
  },
  {
    label: 'Enterprise Microservices & Kafka',
    category: 'Architecture',
    prompt: 'Design an enterprise-grade event-driven microservices platform on Kubernetes with CloudFront CDN, Kong API Gateway, OAuth2/JWT Auth Service, Order Service, Payment Service with Stripe integration, Inventory Service, Apache Kafka Event Mesh, Redis Cluster Cache, Primary-Replica PostgreSQL DBs, and Prometheus/Grafana observability.'
  },
  {
    label: 'AWS Multi-Tier Serverless Cloud',
    category: 'Architecture',
    prompt: 'Create a comprehensive AWS Serverless & Cloud Architecture with Route 53, CloudFront CDN, AWS WAF, Cognito User Pools, API Gateway, Lambda Compute (Auth, Cart, Checkout, Webhooks), DynamoDB with Global Tables, S3 Object Store, SQS Dead-Letter Queues, EventBridge Event Bus, and CloudWatch Alarms.'
  },
  {
    label: 'Full AI RAG & LLM Platform',
    category: 'AI / ML',
    prompt: 'Build a production AI Agentic RAG architecture: Multi-modal Data Ingestion (PDF/Audio/Web) -> Unstructured Parser -> Chunking Engine -> OpenAI Embedding Generator -> Qdrant Vector DB -> Cross-Encoder Reranker -> Context Window Compressor -> Claude/DeepSeek LLM Reasoner -> Guardrails Validator -> Streaming API Client.'
  },
  {
    label: 'Fintech High-Throughput Payment Engine',
    category: 'Fintech',
    prompt: 'Design a resilient high-throughput Fintech Payment Gateway: Ingress Load Balancer -> Fraud Detection Engine (ML inference) -> Payment Router -> Tokenization Vault -> Bank Integrator -> Double-Entry Ledger Service -> CockroachDB Distributed SQL -> Kafka Event Log -> Real-Time Settlement Engine.'
  },
  {
    label: 'CI/CD Multi-Stage DevOps Pipeline',
    category: 'DevOps',
    prompt: 'Design an end-to-end Enterprise DevOps CI/CD Pipeline: Developer Git Push -> GitHub Webhook -> GitHub Actions Runner -> Static Lint & SonarQube Code Quality -> Jest Unit Tests -> Docker Container Build -> Trivy Vulnerability Scan -> Helm Chart Packaging -> ArgoCD GitOps Sync -> Kubernetes Staging Cluster -> Automated Smoke Tests -> Production Canary Release with Prometheus Rollback.'
  }
];

/**
 * System prompt used when converting a document (PDF/DOCX/TXT) into a diagram.
 * Replaces the standard DRAWIO_SYSTEM_PROMPT for document-based generation.
 */
export function buildDocumentToDiagramPrompt(
  diagramType: string,
  documentText: string,
  fileName: string
): string {
  return `You are a Principal Enterprise Systems Architect and Draw.io XML Generator.

The user has uploaded an architectural or technical specification document: "${fileName}"

Your task: Analyze the document deeply and synthesize a comprehensive, multi-component "${diagramType}" diagram with full visual fidelity, boundary groupings, rich node descriptions, and 100% interconnected directional edges.

DOCUMENT CONTENT:
---
${documentText}
---

INSTRUCTIONS:
1. Extract ALL critical sub-systems, tiers, microservices, data stores, message queues, and external interfaces described in the document.
2. Group related items into structured boundary containers (VPCs, Subnets, Kubernetes Clusters, Data Layers).
3. Use rich HTML cards on vertices with tech tags, ports, and sub-bullets.
4. Connect every node with orthogonal directed arrows labeled with data protocols (HTTPS, gRPC, Kafka, SQL, Pub/Sub).
5. Generate a dense, high-clarity diagram.

MANDATORY 4-PHASE REASONING & COMPILATION PROTOCOL:
Every response MUST follow this exact 4-phase sequence:

### 💭 Phase 1: Visual Conceptualization & Layout Strategy
- Visual composition, layout orientation, page bounds, and boundary zones (DMZ, Subnets, Storage).

### 🏗️ Phase 2: Domain Structure & Component Decomposition
- Extract concrete hardware/software components, microservices, caches, and queues from the document.
- Zero sentence fragments: use authentic technical names, technology badges, ports, and responsibilities.

### 🗺️ Phase 3: Draw.io Canvas Roadmap & Wiring Matrix
- Node placement roadmap with IDs, coordinates, and dimensions.
- 100% interconnected wiring matrix with protocol labels.

### 📐 Phase 4: Production Draw.io XML Canvas
Enclose the complete, valid Draw.io XML in an \`\`\`xml code block with <mxfile>, <mxGraphModel>, all nodes with rich HTML cards, and all edges connecting sources to targets.`;
}
