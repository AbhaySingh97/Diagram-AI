import React, { useState, useEffect } from 'react';
import { loginWithGoogle } from '../services/authService';
import { AuthModal, type AuthModalMode } from './AuthModal';
import {
  Terminal,
  Layers,
  Lock,
  FileText,
  ArrowRight,
  Play,
  Check,
  Folder,
  LayoutGrid,
  Settings,
  Share2,
  Download,
  User,
  Cpu,
  Database,
  ChevronRight,
  Plus,
  MousePointer2,
  Square,
  Circle,
  Grid,
  X,
  Sparkles,
  Zap,
  Shield,
  Server,
  Cloud,
  MessageSquare,
  Wand2,
  Workflow,
  CheckCircle2,
  Boxes,
  Code2,
  Key,
  ExternalLink,
  ShieldCheck
} from 'lucide-react';

interface DiagramPreset {
  id: string;
  name: string;
  badge: string;
  prompt: string;
  nodes: {
    source: { title: string; subtitle: string; icon: any; color: string };
    core: { title: string; subtitle: string; icon: any; color: string };
    targets: Array<{ title: string; subtitle: string; icon: any; color: string; speed?: string }>;
  };
}

const PRESETS: DiagramPreset[] = [
  {
    id: 'microservices',
    name: 'Microservices AI',
    badge: 'Trending',
    prompt: 'Design an event-driven AI platform with FastAPI Gateway, Redis Stream, Vector DB, and Celery Workers.',
    nodes: {
      source: { title: 'Client App', subtitle: 'Next.js 15 Web', icon: User, color: 'border-cyan-400 text-cyan-300' },
      core: { title: 'AI Gateway', subtitle: 'FastAPI Router', icon: Cpu, color: 'border-indigo-400 text-indigo-300' },
      targets: [
        { title: 'LLM Orchestrator', subtitle: 'Groq & Gemini', icon: Sparkles, color: 'border-purple-400 text-purple-300', speed: 'animate-laser' },
        { title: 'Vector Store', subtitle: 'Qdrant / Pinecone', icon: Database, color: 'border-emerald-400 text-emerald-300', speed: 'animate-laser-fast' }
      ]
    }
  },
  {
    id: 'cloud_infra',
    name: 'Cloud Kubernetes',
    badge: 'DevOps',
    prompt: 'Production AWS Architecture with ALB, EKS Auto-scaling, RDS Aurora Multi-AZ, and S3 Storage.',
    nodes: {
      source: { title: 'Internet / Route 53', subtitle: 'DNS & SSL', icon: Cloud, color: 'border-blue-400 text-blue-300' },
      core: { title: 'App Load Balancer', subtitle: 'AWS ALB Target', icon: Server, color: 'border-indigo-400 text-indigo-300' },
      targets: [
        { title: 'EKS Cluster', subtitle: 'Auto-scaled Pods', icon: Layers, color: 'border-cyan-400 text-cyan-300', speed: 'animate-laser' },
        { title: 'RDS Aurora Multi-AZ', subtitle: 'PostgreSQL DB', icon: Database, color: 'border-amber-400 text-amber-300', speed: 'animate-laser-fast' }
      ]
    }
  },
  {
    id: 'database_erd',
    name: 'Database ERD',
    badge: 'SQL',
    prompt: 'Normalize an e-commerce schema with Users, Orders, OrderItems, Products, and Stripe Invoices.',
    nodes: {
      source: { title: 'Users Table', subtitle: 'PK: user_id (UUID)', icon: User, color: 'border-emerald-400 text-emerald-300' },
      core: { title: 'Orders Entity', subtitle: 'FK: user_id -> Order', icon: Code2, color: 'border-indigo-400 text-indigo-300' },
      targets: [
        { title: 'Order Items', subtitle: '1:N Line Items', icon: Layers, color: 'border-purple-400 text-purple-300', speed: 'animate-laser' },
        { title: 'Payment Invoices', subtitle: 'Razorpay / Stripe', icon: Lock, color: 'border-cyan-400 text-cyan-300', speed: 'animate-laser-fast' }
      ]
    }
  }
];

interface FlowStepItem {
  id: string;
  stepNumber: string;
  title: string;
  subtitle: string;
  badge: string;
  badgeColor: string;
  icon: any;
  color: string;
  accentBg: string;
  summary: string;
  highlights: string[];
  techStack: string[];
  sampleTitle: string;
  sampleBadge: string;
  sampleContent: string;
}

const FLOW_STEPS: FlowStepItem[] = [
  {
    id: 'step-1',
    stepNumber: '01',
    title: 'Describe or Upload Architecture',
    subtitle: 'Natural Language, SQL Schema, or Docs',
    badge: 'Step 1 • Input & Ingestion',
    badgeColor: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30',
    icon: MessageSquare,
    color: 'from-cyan-500 to-blue-600',
    accentBg: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
    summary: 'Enter any prompt in plain English, paste an SQL schema, or upload architecture documents. Choose your preferred AI engine.',
    highlights: [
      'Natural language prompt processing for microservices, cloud infra, ERD & UML',
      'Direct SQL DDL schema & table relationship parsing',
      'Multi-Model support: Gemini 2.5, Groq Llama 3.3, DeepSeek R1, Claude, OpenAI & Local Ollama',
      'Instant templates for Kubernetes, AWS, Distributed DBs, and API Gateways'
    ],
    techStack: ['Gemini 2.5 Pro', 'Groq Llama 3.3', 'DeepSeek R1', 'SQL DDL Parser'],
    sampleTitle: 'Example User Prompt',
    sampleBadge: 'User Input',
    sampleContent: `"Design a high-availability fintech platform with Next.js web client, API Gateway with token rate limiting, Event-driven Kafka bus, Ledger PostgreSQL database, and Redis session cache."`
  },
  {
    id: 'step-2',
    stepNumber: '02',
    title: 'AI Semantic Topology Reasoning',
    subtitle: 'Entity Extraction & System Boundaries',
    badge: 'Step 2 • Neural Reasoning',
    badgeColor: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30',
    icon: Cpu,
    color: 'from-indigo-500 to-purple-600',
    accentBg: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30',
    summary: 'Our multi-pass LLM pipeline extracts entities, subsystem boundaries, communication protocols, and hierarchical dependencies.',
    highlights: [
      'Automatic entity identification: Clients, Gateways, Microservices, DBs, Caches & Queues',
      'Protocol & transport detection: REST HTTP/2, gRPC, WebSocket, Kafka Pub/Sub',
      'Boundary grouping: VPCs, Security Zones, Subnets & Cluster Containers',
      'Optimized node positioning matrices to eliminate connector spaghetti'
    ],
    techStack: ['Graph Topology Engine', 'Entity Classifier', 'Boundary Synthesizer'],
    sampleTitle: 'Synthesized Architecture Graph Topology',
    sampleBadge: 'Topology Spec',
    sampleContent: `{
  "system": "Fintech Core Banking",
  "containers": [
    { "id": "public_vpc", "label": "Public Subnet (ALB + WAF)" },
    { "id": "private_vpc", "label": "Private Microservices Mesh" }
  ],
  "nodes": [
    { "id": "n1", "label": "Web Client", "type": "client" },
    { "id": "n2", "label": "API Gateway", "type": "gateway", "props": { "rateLimit": "10k req/s" } },
    { "id": "n3", "label": "Kafka Event Bus", "type": "queue" },
    { "id": "n4", "label": "PostgreSQL DB", "type": "database", "props": { "multiAZ": true } }
  ],
  "edges": [
    { "from": "n1", "to": "n2", "protocol": "HTTPS" },
    { "from": "n2", "to": "n3", "protocol": "Event Stream" },
    { "from": "n3", "to": "n4", "protocol": "WAL Sync" }
  ]
}`
  },
  {
    id: 'step-3',
    stepNumber: '03',
    title: 'Vector Draw.io XML Synthesis',
    subtitle: 'Orthogonal Wiring & Auto-Layout',
    badge: 'Step 3 • Vector Synthesis',
    badgeColor: 'bg-purple-500/10 text-purple-300 border-purple-500/30',
    icon: Workflow,
    color: 'from-purple-500 to-pink-600',
    accentBg: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
    summary: 'The diagram engine compiles the topology into valid Draw.io mxGraph XML with orthogonal connector coordinates and automatic visual styling.',
    highlights: [
      'Native mxCell and mxGeometry XML structure compatible with Draw.io / diagrams.net',
      'Collision-free orthogonal edge routing with customizable arrowheads and line hops',
      'Integrated XML Sanitizer auto-heals orphan attributes and syntax errors',
      'Themed color palettes matching modern developer design standards'
    ],
    techStack: ['mxGraph XML Spec', 'Orthogonal Wire Router', 'Auto-Healer Parser'],
    sampleTitle: 'Generated Native Draw.io XML',
    sampleBadge: 'mxGraph XML',
    sampleContent: `<mxfile host="app.diagrams.net" modified="2026-09-20T14:00:00Z" agent="DiagramAI/1.2">
  <diagram id="FintechArch" name="Architecture Overview">
    <mxGraphModel dx="1280" dy="720" grid="1" gridSize="10" guides="1" tooltips="1">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <mxCell id="c1" value="Private Microservices Mesh" style="swimlane;whiteSpace=wrap;html=1;fillColor=#1e1b4b;strokeColor=#6366f1;fontColor=#ffffff;" vertex="1" parent="1">
          <mxGeometry x="280" y="100" width="600" height="380" as="geometry" />
        </mxCell>
        <mxCell id="n2" value="API Gateway\\n(FastAPI Router)" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#4338ca;strokeColor=#818cf8;fontColor=#ffffff;fontStyle=1;" vertex="1" parent="c1">
          <mxGeometry x="40" y="80" width="140" height="60" as="geometry" />
        </mxCell>
        <mxCell id="e1" value="gRPC Event" style="edgeStyle=orthogonalEdgeStyle;rounded=0;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#38bdf8;strokeWidth=2;" edge="1" parent="c1" source="n2" target="n3">
          <mxGeometry relative="1" as="geometry" />
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`
  },
  {
    id: 'step-4',
    stepNumber: '04',
    title: 'Atlas Draw.io Canvas & Iterative AI Chat',
    subtitle: 'Interactive Canvas Editing & AI Refinements',
    badge: 'Step 4 • Studio & AI Chat',
    badgeColor: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
    icon: Wand2,
    color: 'from-emerald-500 to-teal-600',
    accentBg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    summary: 'Diagrams load instantly in the Atlas Draw.io editor with full shape drag-and-drop, format styling, and multi-turn conversational AI refinement.',
    highlights: [
      'Full Draw.io toolbar unlocked: shapes, format panels, layers, and arrangement tools',
      'Conversational AI updates: "Add a Redis cache layer", "Group by AWS VPCs"',
      'Direct drag-and-drop shape creation, wire snapping, and text editing',
      'Dual-view mode: Toggle between live diagram canvas and XML code editor'
    ],
    techStack: ['Draw.io Atlas Suite', 'Multi-Turn Chat', 'Realtime Canvas Sync'],
    sampleTitle: 'Multi-Turn AI Modification Chat',
    sampleBadge: 'AI Assistant',
    sampleContent: `User: "Add a Redis cluster between API Gateway and DB for cache-aside reads, and add a Prometheus monitoring pod."

Diagram AI: "Updated architecture diagram!
  ✓ Added Redis Cluster (port 6379) with orthogonal cache-aside edge.
  ✓ Added Prometheus Metrics Scraper attached to API Gateway & Workers.
  ✓ Rebalanced canvas layout and preserved existing wire coordinates."`
  },
  {
    id: 'step-5',
    stepNumber: '05',
    title: 'Secure Cloud Vault & Universal Export',
    subtitle: 'Auto-Sync, PNG, SVG, PDF & .drawio',
    badge: 'Step 5 • Vault & Export',
    badgeColor: 'bg-blue-500/10 text-blue-300 border-blue-500/30',
    icon: Download,
    color: 'from-blue-500 to-indigo-600',
    accentBg: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
    summary: 'Diagrams are auto-saved to your private Firestore Cloud Vault with full versioning, and can be exported into any vector or image format in 1-click.',
    highlights: [
      'Cloud Diagram Vault with instant autosave, diagram search, and naming',
      '1-Click Export to High-Res PNG (300 DPI), Vector SVG, PDF, XML, or native .drawio file',
      'Seamless import into draw.io, VS Code Draw.io extension, Confluence, and Notion',
      'Shareable read-only links and team documentation export'
    ],
    techStack: ['Firestore Cloud Vault', 'Vector SVG/PNG Exporter', 'Universal .drawio'],
    sampleTitle: 'Export & Cloud Vault Output',
    sampleBadge: 'Export Matrix',
    sampleContent: `📦 Cloud Vault & Export Assets:
  ├── 📄 fintech_architecture.drawio       (Native Draw.io Vector File)
  ├── 🖼️ fintech_architecture.svg          (Infinitely Scalable Vector Graphic)
  ├── 🖼️ fintech_architecture.png          (300 DPI Ultra HD Raster Image)
  ├── 📑 fintech_architecture.pdf          (Executive System Design Document)
  └── 🔒 Cloud Sync: Encrypted & Stored in Your Diagram AI Vault`
  }
];

interface WelcomePageProps {
  onOpenAuth?: (mode?: 'signin' | 'signup') => void;
}

export function WelcomePage({ onOpenAuth }: WelcomePageProps = {}) {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('signup');
  const [emailInput, setEmailInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const triggerAuth = (mode: 'signin' | 'signup' = 'signup') => {
    if (onOpenAuth) {
      onOpenAuth(mode);
    } else {
      setAuthModalMode(mode);
      setIsAuthModalOpen(true);
    }
  };
  const [activeStep, setActiveStep] = useState(0);
  const [activeFlowStep, setActiveFlowStep] = useState(0);
  const [selectedPresetIdx, setSelectedPresetIdx] = useState(0);
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  // Cycle animated active state across architecture nodes
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % 4);
    }, 2400);
    return () => clearInterval(timer);
  }, []);

  // Subtle interactive parallax tracker for background glow
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const { clientX, clientY } = e;
    setMousePos({
      x: (clientX / window.innerWidth - 0.5) * 40,
      y: (clientY / window.innerHeight - 0.5) * 40
    });
  };

  const handleGoogleSignIn = async () => {
    try {
      setIsSigningIn(true);
      setError(null);
      const result = await loginWithGoogle();
      if (result.error) {
        setError(result.error);
        setIsSigningIn(false);
      }
    } catch (err: any) {
      setError(err.message || 'Google sign-in failed');
      setIsSigningIn(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    triggerAuth('signup');
  };

  const currentPreset = PRESETS[selectedPresetIdx];
  const SourceIcon = currentPreset.nodes.source.icon;
  const CoreIcon = currentPreset.nodes.core.icon;
  const Target1Icon = currentPreset.nodes.targets[0].icon;
  const Target2Icon = currentPreset.nodes.targets[1].icon;

  const currentFlowStep = FLOW_STEPS[activeFlowStep];
  const CurrentFlowIcon = currentFlowStep.icon;

  return (
    <div
      onMouseMove={handleMouseMove}
      className="relative min-h-screen w-full bg-[#030712] text-slate-100 flex flex-col overflow-x-hidden overflow-y-auto font-sans selection:bg-indigo-500 selection:text-white"
    >
      
      {/* ── Background Dynamic Ambient Lighting & Cosmic Mesh ── */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden glow-mesh opacity-90">
        {/* Parallax Floating Orb 1 */}
        <div
          style={{ transform: `translate(${mousePos.x * -1}px, ${mousePos.y * -1}px)` }}
          className="absolute -top-[15%] right-[15%] w-[50vw] h-[50vw] rounded-full bg-gradient-to-br from-indigo-600/20 via-purple-600/15 to-transparent blur-[140px] transition-transform duration-700 ease-out"
        />
        
        {/* Parallax Floating Orb 2 */}
        <div
          style={{ transform: `translate(${mousePos.x * 0.8}px, ${mousePos.y * 0.8}px)` }}
          className="absolute top-[40%] -left-[10%] w-[45vw] h-[45vw] rounded-full bg-gradient-to-tr from-cyan-600/18 via-blue-600/12 to-transparent blur-[140px] transition-transform duration-700 ease-out"
        />

        {/* Subtle geometric dot grid overlay */}
        <div className="absolute inset-0 bg-[radial-gradient(#ffffff0a_1px,transparent_1px)] [background-size:24px_24px]" />
      </div>

      {/* ── 1. Top Navigation Bar ── */}
      <header className="relative z-30 h-20 w-full px-6 sm:px-10 lg:px-16 flex items-center justify-between border-b border-white/[0.08] bg-[#030712]/75 backdrop-blur-2xl">
        
        {/* Brand Logo & Name */}
        <div className="flex items-center gap-3.5 select-none group cursor-pointer">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500/20 via-purple-500/10 to-cyan-500/20 border border-indigo-500/40 shadow-[0_0_25px_rgba(99,102,241,0.3)] flex items-center justify-center relative overflow-hidden group-hover:scale-105 transition duration-300">
            {/* Ambient inner glow */}
            <div className="absolute inset-0 bg-gradient-to-br from-cyan-400/20 via-indigo-600/30 to-violet-600/20 opacity-70 group-hover:opacity-100 transition" />
            
            {/* Custom 3D Isometric Neural Network Cube */}
            <svg viewBox="0 0 40 40" className="w-6 h-6 text-white relative z-10" fill="none">
              <circle cx="8" cy="8" r="2.5" fill="#38bdf8" />
              <circle cx="32" cy="8" r="2.5" fill="#818cf8" />
              <circle cx="32" cy="32" r="2.5" fill="#c084fc" />
              <circle cx="8" cy="32" r="2.5" fill="#38bdf8" />
              <circle cx="20" cy="20" r="3.5" fill="#ffffff" />
              <circle cx="20" cy="20" r="6" stroke="#818cf8" strokeWidth="1" strokeDasharray="2 2" />
              <path d="M8 8 L20 20 L32 8" stroke="#818cf8" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M8 32 L20 20 L32 32" stroke="#818cf8" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M8 8 L8 32 M32 8 L32 32" stroke="#38bdf8" strokeWidth="1" strokeDasharray="2 2" opacity="0.6" />
            </svg>
          </div>

          <div className="flex flex-col">
            <span className="text-lg font-black tracking-tight text-white flex items-center gap-1.5">
              Diagram AI
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 font-mono font-bold">
                PRO
              </span>
            </span>
            <span className="text-[9px] font-mono tracking-widest text-[#818cf8] uppercase font-bold">
              NEURAL ARCHITECTURE STUDIO
            </span>
          </div>
        </div>

        {/* Right Nav Badges & Action */}
        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 font-medium px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>AI Reasoning Live</span>
          </div>

          <button
            onClick={() => triggerAuth('signin')}
            className="text-xs font-semibold text-slate-300 hover:text-white transition px-3 py-1.5 rounded-lg hover:bg-white/[0.05] cursor-pointer"
          >
            Sign In
          </button>

          <button
            onClick={() => triggerAuth('signup')}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 shadow-[0_0_20px_rgba(99,102,241,0.35)] hover:shadow-[0_0_30px_rgba(99,102,241,0.5)] transition-all duration-300 active:scale-95 cursor-pointer flex items-center gap-2"
          >
            <span>Get Started Free</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ── 2. Main Hero Section ── */}
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-6 sm:px-10 lg:px-12 pt-8 pb-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        
        {/* ── Left Column: Headline, Controls & Interactive Live Mockup (Col 1-7) ── */}
        <div className="lg:col-span-7 flex flex-col justify-start pt-2">
          
          {/* Top Announcement Badge */}
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#0d1322]/90 border border-indigo-500/30 backdrop-blur-xl w-fit mb-6 hover:border-indigo-400/60 transition cursor-pointer shadow-lg shadow-indigo-950/40">
            <span className="px-2 py-0.5 rounded-full bg-indigo-500/30 text-indigo-300 text-[11px] font-mono font-bold">
              v1.3.0
            </span>
            <div className="flex items-center gap-1.5 text-xs text-cyan-300 font-medium">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
              <span>Multi-LLM Native Draw.io Engine</span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
          </div>

          {/* Main Headline */}
          <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-black tracking-tight text-white leading-[1.12] mb-5">
            Architect Systems <br />
            at the <span className="bg-gradient-to-r from-purple-400 via-indigo-400 to-cyan-400 bg-clip-text text-transparent animate-text-shimmer">Speed of Thought.</span>
          </h1>

          {/* Subtitle Description */}
          <p className="text-sm sm:text-base text-slate-300/90 leading-relaxed max-w-xl mb-8 font-normal">
            Convert natural language, SQL schemas, and documents into production-ready, fully connected Draw.io diagrams with multi-LLM reasoning, auto-routed orthogonal wiring, and secure cloud vaults.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-wrap items-center gap-4 mb-8">
            <button
              onClick={handleGoogleSignIn}
              className="px-6 py-3.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 shadow-[0_0_25px_rgba(59,130,246,0.4)] flex items-center gap-2.5 transition-all duration-300 active:scale-95 cursor-pointer"
            >
              <span>Start Building Free</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => setShowDemoModal(true)}
              className="px-5 py-3.5 rounded-xl text-sm font-semibold text-slate-200 bg-white/[0.05] border border-white/10 hover:bg-white/[0.1] hover:text-white flex items-center gap-2.5 transition active:scale-95 cursor-pointer backdrop-blur-md"
            >
              <div className="w-5 h-5 rounded-full bg-white flex items-center justify-center text-slate-900 shadow-xs">
                <Play className="w-2.5 h-2.5 fill-slate-900 ml-0.5" />
              </div>
              <span>Watch Live Demo</span>
            </button>
          </div>

          {/* Trust Badges Strip */}
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-300 font-medium mb-8">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-cyan-500/20 border border-cyan-400/60 flex items-center justify-center text-cyan-400 shadow-xs">
                <Check className="w-2.5 h-2.5" />
              </div>
              <span>24h Free Trial</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-indigo-500/20 border border-indigo-400/60 flex items-center justify-center text-indigo-400 shadow-xs">
                <Zap className="w-2.5 h-2.5" />
              </div>
              <span>Instant Setup</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-purple-500/20 border border-purple-400/60 flex items-center justify-center text-purple-400 shadow-xs">
                <Shield className="w-2.5 h-2.5" />
              </div>
              <span>100% Native Draw.io XML</span>
            </div>
          </div>

          {/* Preset Category Switcher */}
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs font-semibold text-slate-400">Live Preview:</span>
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#090d16] border border-slate-800">
              {PRESETS.map((preset, idx) => (
                <button
                  key={preset.id}
                  onClick={() => setSelectedPresetIdx(idx)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer flex items-center gap-1.5 ${
                    selectedPresetIdx === idx
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <span>{preset.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ── App Workspace / Canvas UI Mockup ── */}
          <div className="relative rounded-2xl bg-[#080c16] border border-slate-800/90 shadow-[0_25px_60px_rgba(0,0,0,0.7)] overflow-hidden transition-all duration-300 hover:border-indigo-500/40 group">
            
            {/* Window Top Bar */}
            <div className="h-11 px-4 border-b border-slate-800/90 bg-[#0b0f1d] flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5">
                <div className="w-4 h-4 rounded-md bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-ping" />
                </div>
                <span className="font-bold text-white text-xs">Diagram AI Studio</span>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-slate-300 text-xs font-medium font-mono">{currentPreset.name}</span>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-mono">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse" />
                  <span>Real-Time Engine</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleGoogleSignIn}
                  className="px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/10 text-slate-300 text-[11px] flex items-center gap-1.5 hover:bg-white/10 transition cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>Export</span>
                </button>
                <button
                  onClick={handleGoogleSignIn}
                  className="px-3 py-1 rounded-lg bg-[#4f46e5] text-white font-medium text-[11px] flex items-center gap-1.5 hover:bg-[#4338ca] transition shadow-xs cursor-pointer"
                >
                  <Share2 className="w-3 h-3" />
                  <span>Share</span>
                </button>
                <div className="w-6 h-6 rounded-full bg-indigo-950 border border-indigo-500/40 text-indigo-300 font-bold text-[10px] flex items-center justify-center shadow-xs">
                  AI
                </div>
              </div>
            </div>

            {/* Window Body (Sidebar + Node Canvas) */}
            <div className="flex h-64 bg-[#050812]">
              
              {/* Left Mini Sidebar */}
              <div className="w-36 border-r border-slate-800/80 bg-[#070a14] p-2.5 flex flex-col justify-between select-none">
                <div className="space-y-2">
                  <button
                    onClick={handleGoogleSignIn}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-[11px] font-semibold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Diagram</span>
                  </button>

                  <div className="space-y-1 pt-1 text-[11px] text-slate-400 font-medium">
                    <div className="flex items-center gap-2 px-2 py-1 rounded-md hover:bg-white/[0.04] cursor-pointer">
                      <Folder className="w-3 h-3 text-slate-500" />
                      <span>Projects</span>
                    </div>
                    <div className="flex items-center gap-2 px-2 py-1 rounded-md hover:bg-white/[0.04] cursor-pointer">
                      <LayoutGrid className="w-3 h-3 text-slate-500" />
                      <span>Templates</span>
                    </div>
                    <div className="flex items-center gap-2 px-2 py-1 rounded-md bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 cursor-pointer">
                      <Terminal className="w-3 h-3 text-cyan-400" />
                      <span>AI Assist</span>
                    </div>
                    <div className="flex items-center gap-2 px-2 py-1 rounded-md hover:bg-white/[0.04] cursor-pointer">
                      <Lock className="w-3 h-3 text-slate-500" />
                      <span>Cloud Vault</span>
                    </div>
                    <div className="flex items-center gap-2 px-2 py-1 rounded-md hover:bg-white/[0.04] cursor-pointer">
                      <Settings className="w-3 h-3 text-slate-500" />
                      <span>Settings</span>
                    </div>
                  </div>
                </div>

                {/* Toolbar icons bottom strip */}
                <div className="flex items-center justify-around pt-2 border-t border-slate-800 text-slate-500">
                  <MousePointer2 className="w-3 h-3 text-indigo-400" />
                  <Square className="w-3 h-3 hover:text-slate-300" />
                  <Circle className="w-3 h-3 hover:text-slate-300" />
                  <Grid className="w-3 h-3 hover:text-slate-300" />
                </div>
              </div>

              {/* Main Interactive Diagram Canvas with Real-Time Glowing Signal Paths */}
              <div className="flex-1 relative bg-[radial-gradient(#ffffff15_1px,transparent_1px)] [background-size:14px_14px] p-6 flex items-center justify-center overflow-hidden">
                
                {/* SVG Connections Canvas with Moving Laser Flows */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none" xmlns="http://www.w3.org/2000/svg">
                  {/* Track 1: Source to Core */}
                  <path d="M 120 70 L 120 120" stroke="#1e293b" strokeWidth="2" fill="none" />
                  <path d="M 120 70 L 120 120" stroke="#38bdf8" strokeWidth="2" className="animate-laser" fill="none" />

                  {/* Track 2: Core to Target 1 */}
                  <path d="M 190 145 L 235 145 L 235 85 L 260 85" stroke="#1e293b" strokeWidth="2" fill="none" />
                  <path d="M 190 145 L 235 145 L 235 85 L 260 85" stroke="#818cf8" strokeWidth="2" className="animate-laser" fill="none" />

                  {/* Track 3: Core to Target 2 */}
                  <path d="M 190 145 L 235 145 L 235 200 L 260 200" stroke="#1e293b" strokeWidth="2" fill="none" />
                  <path d="M 190 145 L 235 145 L 235 200 L 260 200" stroke="#34d399" strokeWidth="2" className="animate-laser-fast" fill="none" />
                </svg>

                {/* Architecture Nodes with Live Pulse State */}
                <div className="relative w-full h-full flex items-center justify-between px-4 z-10">
                  
                  {/* Left Column Nodes */}
                  <div className="flex flex-col gap-10">
                    {/* Node 1: Source */}
                    <div className={`px-3 py-2 rounded-xl bg-[#0c1527] border transition-all duration-300 text-[11px] font-medium text-slate-200 flex items-center gap-2 shadow-lg ${
                      activeStep === 0
                        ? 'border-cyan-400 ring-2 ring-cyan-400/20 shadow-[0_0_15px_rgba(56,189,248,0.3)] scale-105'
                        : 'border-blue-500/40'
                    }`}>
                      <SourceIcon className={`w-3.5 h-3.5 ${activeStep === 0 ? 'text-cyan-300' : 'text-blue-400'}`} />
                      <div>
                        <div className="font-bold text-white text-[11px]">{currentPreset.nodes.source.title}</div>
                        <div className="text-[9px] text-slate-400 font-mono">{currentPreset.nodes.source.subtitle}</div>
                      </div>
                    </div>

                    {/* Node 2: Core Orchestrator */}
                    <div className={`px-3.5 py-2.5 rounded-xl bg-[#14122e] border transition-all duration-300 text-[11px] font-bold text-white flex items-center gap-2 shadow-lg ${
                      activeStep === 1
                        ? 'border-indigo-400 ring-2 ring-indigo-400/30 shadow-[0_0_20px_rgba(99,102,241,0.4)] scale-105'
                        : 'border-indigo-500/60 shadow-[0_0_15px_rgba(99,102,241,0.2)]'
                    }`}>
                      <CoreIcon className={`w-4 h-4 ${activeStep === 1 ? 'text-pink-300' : 'text-indigo-400'}`} />
                      <div>
                        <div className="font-bold text-white text-[11px]">{currentPreset.nodes.core.title}</div>
                        <div className="text-[9px] text-indigo-300 font-mono">{currentPreset.nodes.core.subtitle}</div>
                      </div>
                    </div>
                  </div>

                  {/* Right Column Target Nodes */}
                  <div className="flex flex-col gap-12">
                    {/* Target 1 */}
                    <div className={`px-3.5 py-2 rounded-xl bg-[#0d1322] border transition-all duration-300 text-[11px] font-medium text-slate-300 flex items-center gap-2 shadow-md ${
                      activeStep === 2
                        ? 'border-purple-400 ring-2 ring-purple-400/20 shadow-[0_0_15px_rgba(192,132,252,0.3)] scale-105 text-white'
                        : 'border-slate-700/80'
                    }`}>
                      <Target1Icon className={`w-3.5 h-3.5 ${activeStep === 2 ? 'text-purple-300' : 'text-purple-400'}`} />
                      <div>
                        <div className="font-bold text-white text-[11px]">{currentPreset.nodes.targets[0].title}</div>
                        <div className="text-[9px] text-slate-400 font-mono">{currentPreset.nodes.targets[0].subtitle}</div>
                      </div>
                    </div>

                    {/* Target 2 */}
                    <div className={`px-3.5 py-2 rounded-xl bg-[#0d1322] border transition-all duration-300 text-[11px] font-medium text-slate-300 flex items-center gap-2 shadow-md ${
                      activeStep === 3
                        ? 'border-emerald-400 ring-2 ring-emerald-400/20 shadow-[0_0_15px_rgba(52,211,153,0.3)] scale-105 text-white'
                        : 'border-slate-700/80'
                    }`}>
                      <Target2Icon className={`w-3.5 h-3.5 ${activeStep === 3 ? 'text-emerald-300' : 'text-emerald-400'}`} />
                      <div>
                        <div className="font-bold text-white text-[11px]">{currentPreset.nodes.targets[1].title}</div>
                        <div className="text-[9px] text-slate-400 font-mono">{currentPreset.nodes.targets[1].subtitle}</div>
                      </div>
                    </div>
                  </div>

                </div>

              </div>

            </div>

          </div>

        </div>

        {/* ── Right Column: Auth Box & 4 Feature Rows (Col 8-12) ── */}
        <div className="lg:col-span-5 flex flex-col gap-6 pt-2">
          
          {/* Instant Access Auth Card */}
          <div className="rounded-3xl glass-card border border-slate-700/80 p-7 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.5)] relative overflow-hidden">
            
            {/* Ambient Corner Flare */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />

            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
              <span>Get instant access</span>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono font-bold">
                Free 24h
              </span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Sign in with Google to activate your single-use 24-hour free trial.
            </p>

            {/* Google Sign-in Primary Button */}
            <button
              onClick={handleGoogleSignIn}
              disabled={isSigningIn}
              className="w-full mt-6 py-3.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm flex items-center justify-center gap-3 transition-all duration-200 shadow-[0_4px_15px_rgba(255,255,255,0.15)] hover:shadow-[0_6px_25px_rgba(255,255,255,0.25)] active:scale-98 disabled:opacity-60 cursor-pointer"
            >
              {isSigningIn ? (
                <div className="flex items-center gap-2 text-slate-800">
                  <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  <span>Authenticating...</span>
                </div>
              ) : (
                <>
                  <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            {/* Divider */}
            <div className="my-5 flex items-center gap-3">
              <div className="flex-1 h-px bg-slate-800" />
              <span className="text-[11px] text-slate-500 font-medium">or continue with email</span>
              <div className="flex-1 h-px bg-slate-800" />
            </div>

            {/* Email form */}
            <form onSubmit={handleEmailSubmit} className="space-y-3">
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="you@company.com"
                className="w-full px-4 py-3 rounded-xl bg-[#060912] border border-slate-700/80 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition shadow-inner"
              />

              <button
                type="submit"
                disabled={isSigningIn}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] hover:from-[#4338ca] hover:to-[#6d28d9] text-white font-semibold text-sm transition shadow-lg shadow-indigo-500/25 active:scale-98 cursor-pointer"
              >
                Continue
              </button>
            </form>

            {error && (
              <div className="mt-3 p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs text-center">
                {error}
              </div>
            )}

            {/* Terms text */}
            <p className="text-[11px] text-slate-400 text-center mt-5 leading-relaxed">
              By continuing, you agree to our{' '}
              <a href="#terms" className="underline hover:text-slate-300">Terms of Service</a>{' '}
              and{' '}
              <a href="#privacy" className="underline hover:text-slate-300">Privacy Policy</a>.
            </p>
          </div>

          {/* ── 4 Feature Rows List ── */}
          <div className="space-y-3.5 pt-2">
            
            {/* Feature 1: AI-Powered Diagram Generation */}
            <div className="flex items-start gap-3.5 p-3 rounded-2xl glass-card glass-card-hover">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center text-cyan-400 shrink-0 shadow-[0_0_15px_rgba(6,182,212,0.15)]">
                <Terminal className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">AI-Powered Diagram Generation</h4>
                <p className="text-xs text-slate-400 mt-0.5">From prompts, docs, or SQL schemas into valid XML</p>
              </div>
            </div>

            {/* Feature 2: Multi-LLM Reasoning */}
            <div className="flex items-start gap-3.5 p-3 rounded-2xl glass-card glass-card-hover">
              <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/25 flex items-center justify-center text-purple-400 shrink-0 shadow-[0_0_15px_rgba(168,85,247,0.15)]">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Multi-LLM Reasoning</h4>
                <p className="text-xs text-slate-400 mt-0.5">Supports Groq, Google Gemini, OpenRouter & Local LLMs</p>
              </div>
            </div>

            {/* Feature 3: Secure Cloud Vault */}
            <div className="flex items-start gap-3.5 p-3 rounded-2xl glass-card glass-card-hover">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0 shadow-[0_0_15px_rgba(16,185,129,0.15)]">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Secure Cloud Vault</h4>
                <p className="text-xs text-slate-400 mt-0.5">Store, version, and sync your architecture diagrams</p>
              </div>
            </div>

            {/* Feature 4: Full Interactive Draw.io Suite */}
            <div className="flex items-start gap-3.5 p-3 rounded-2xl glass-card glass-card-hover">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-blue-400 shrink-0 shadow-[0_0_15px_rgba(59,130,246,0.15)]">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Full Interactive Draw.io Editor</h4>
                <p className="text-xs text-slate-400 mt-0.5">Direct canvas drag-and-drop, export to PNG, SVG & .drawio</p>
              </div>
            </div>

          </div>

        </div>

      </main>

      {/* ── 2.5 Free API Keys Guide: How to Connect & Use ── */}
      <section id="free-api-keys" className="relative z-10 w-full max-w-7xl mx-auto px-6 sm:px-10 lg:px-12 py-12 sm:py-16 border-t border-white/[0.08]">
        
        {/* Section Header */}
        <div className="flex flex-col items-center text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-mono font-bold uppercase tracking-wider mb-4 shadow-[0_0_15px_rgba(6,182,212,0.2)]">
            <Key className="w-3.5 h-3.5 text-cyan-400" />
            <span>100% Free AI Keys • Bring Your Own Key</span>
          </div>

          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white leading-tight">
            How It Works with <br />
            <span className="bg-gradient-to-r from-cyan-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent">
              Free API Keys from Leading Providers
            </span>
          </h2>

          <p className="text-sm sm:text-base text-slate-300 mt-4 leading-relaxed max-w-2xl">
            Diagram AI runs with a transparent <strong>Bring Your Own Key (BYOK)</strong> architecture. You don&apos;t pay us for AI tokens! Simply connect a <strong>100% free API key</strong> from Google Gemini, Groq, or OpenRouter to get unlimited, ultra-fast diagrams.
          </p>
        </div>

        {/* 3 Major Free Providers Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          
          {/* Provider 1: Google Gemini */}
          <div className="p-6 rounded-3xl bg-[#080d1e] border border-cyan-500/30 shadow-[0_10px_35px_rgba(6,182,212,0.1)] flex flex-col justify-between relative overflow-hidden group hover:border-cyan-400 transition-all duration-300">
            <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />

            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.2)]">
                  <Sparkles className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                  15 Req/Min Free
                </span>
              </div>

              <h3 className="text-xl font-bold text-white mb-1">Google Gemini</h3>
              <p className="text-xs font-mono text-cyan-400 mb-3">Google AI Studio • Recommended</p>
              
              <p className="text-xs text-slate-300 leading-relaxed mb-4">
                Exceptional multi-turn reasoning and complex system architecture design. Supports <strong>Gemini 2.5 Flash</strong> and <strong>Gemini 2.5 Pro</strong> for rich topologies.
              </p>

              <div className="space-y-1.5 text-[11px] text-slate-400 font-mono mb-6">
                <div className="flex items-center gap-1.5 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
                  <span>No credit card required</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Free 15 RPM / 1M tokens/day</span>
                </div>
              </div>
            </div>

            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 hover:border-cyan-400 text-cyan-300 font-bold text-xs flex items-center justify-center gap-2 transition active:scale-98 shadow-xs"
            >
              <span>Get Free Google Key</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Provider 2: Groq Cloud */}
          <div className="p-6 rounded-3xl bg-[#080d1e] border border-indigo-500/30 shadow-[0_10px_35px_rgba(99,102,241,0.1)] flex flex-col justify-between relative overflow-hidden group hover:border-indigo-400 transition-all duration-300">
            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />

            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shadow-[0_0_20px_rgba(99,102,241,0.2)]">
                  <Zap className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                  300+ Tokens/Sec Free
                </span>
              </div>

              <h3 className="text-xl font-bold text-white mb-1">Groq Cloud</h3>
              <p className="text-xs font-mono text-indigo-400 mb-3">Ultra-Fast LPU Inference</p>
              
              <p className="text-xs text-slate-300 leading-relaxed mb-4">
                Generates full Draw.io diagrams in under 1 second using <strong>Llama 3.3 70B</strong> and <strong>DeepSeek R1</strong> with zero queue delay.
              </p>

              <div className="space-y-1.5 text-[11px] text-slate-400 font-mono mb-6">
                <div className="flex items-center gap-1.5 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Instant 1-second generation</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Generous free developer tier</span>
                </div>
              </div>
            </div>

            <a
              href="https://console.groq.com/keys"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/40 hover:border-indigo-400 text-indigo-300 font-bold text-xs flex items-center justify-center gap-2 transition active:scale-98 shadow-xs"
            >
              <span>Get Free Groq Key</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Provider 3: OpenRouter */}
          <div className="p-6 rounded-3xl bg-[#080d1e] border border-purple-500/30 shadow-[0_10px_35px_rgba(168,85,247,0.1)] flex flex-col justify-between relative overflow-hidden group hover:border-purple-400 transition-all duration-300">
            <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 rounded-full blur-2xl pointer-events-none" />

            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400 shadow-[0_0_20px_rgba(168,85,247,0.2)]">
                  <Cpu className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40">
                  Free Models Tier
                </span>
              </div>

              <h3 className="text-xl font-bold text-white mb-1">OpenRouter</h3>
              <p className="text-xs font-mono text-purple-400 mb-3">Unified Multi-Model Hub</p>
              
              <p className="text-xs text-slate-300 leading-relaxed mb-4">
                One free key grants access to multiple free models including <strong>Qwen 2.5 Coder 32B Free</strong>, <strong>DeepSeek R1 Free</strong>, and <strong>Llama 3.3 Free</strong>.
              </p>

              <div className="space-y-1.5 text-[11px] text-slate-400 font-mono mb-6">
                <div className="flex items-center gap-1.5 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-purple-400" />
                  <span>Access all free open-source models</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-purple-400" />
                  <span>Zero subscription fees</span>
                </div>
              </div>
            </div>

            <a
              href="https://openrouter.ai/keys"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/40 hover:border-purple-400 text-purple-300 font-bold text-xs flex items-center justify-center gap-2 transition active:scale-98 shadow-xs"
            >
              <span>Get Free OpenRouter Key</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

        </div>

        {/* 3-Step Setup Instructions Bar */}
        <div className="rounded-3xl bg-[#090e1f] border border-slate-700/80 p-6 sm:p-8 shadow-xl">
          <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-indigo-400" />
            <span>How to Connect Your Key in 3 Easy Steps</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            <div className="flex items-start gap-4">
              <div className="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 font-mono font-bold flex items-center justify-center shrink-0 text-sm">
                1
              </div>
              <div>
                <h4 className="text-sm font-bold text-white mb-1">Get Your Free Key</h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Click on Google AI Studio, Groq, or OpenRouter above and copy your free API key in seconds.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 font-mono font-bold flex items-center justify-center shrink-0 text-sm">
                2
              </div>
              <div>
                <h4 className="text-sm font-bold text-white mb-1">Open Settings in App</h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Sign into Diagram AI, click the <strong>Settings (⚙️)</strong> icon in the top-right navbar, and select your provider.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 font-mono font-bold flex items-center justify-center shrink-0 text-sm">
                3
              </div>
              <div>
                <h4 className="text-sm font-bold text-white mb-1">Paste & Generate</h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Paste your key and click <strong>Save</strong>. You now have unlimited, instant AI diagramming!
                </p>
              </div>
            </div>

          </div>

          {/* Privacy Guarantee footer banner */}
          <div className="mt-6 pt-6 border-t border-slate-800 flex items-center gap-3 text-xs text-slate-400">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>
              <strong>Private & Client-Side Secure:</strong> Your API keys remain strictly stored in your browser&apos;s local storage (<code className="text-indigo-400">localStorage</code>) and talk directly to the AI provider. Diagram AI never proxies, stores, or logs your keys.
            </span>
          </div>
        </div>

      </section>

      {/* ── 3. Full Flow Diagram / How to Use Guide ── */}
      <section id="how-to-use" className="relative z-10 w-full max-w-7xl mx-auto px-6 sm:px-10 lg:px-12 py-16 sm:py-24 border-t border-white/[0.08]">
        
        {/* Section Header */}
        <div className="flex flex-col items-center text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-mono font-bold uppercase tracking-wider mb-4 shadow-[0_0_15px_rgba(99,102,241,0.2)]">
            <Workflow className="w-3.5 h-3.5 text-indigo-400" />
            <span>End-to-End Workflow</span>
          </div>

          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white leading-tight">
            How Diagram AI Works: <br />
            <span className="bg-gradient-to-r from-cyan-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent">
              From Idea to Production Architecture
            </span>
          </h2>

          <p className="text-sm sm:text-base text-slate-400 mt-4 leading-relaxed max-w-2xl">
            A seamless 5-stage pipeline designed for software architects, DevOps engineers, and full-stack developers. Click any stage below to inspect the underlying reasoning and XML synthesis.
          </p>
        </div>

        {/* ── Interactive 5-Stage Step Navigation Rail ── */}
        <div className="relative mb-12">
          {/* Background connecting rail for desktop */}
          <div className="hidden lg:block absolute top-1/2 left-8 right-8 h-[2px] bg-slate-800 -translate-y-1/2 z-0" />
          
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 relative z-10">
            {FLOW_STEPS.map((step, idx) => {
              const StepIcon = step.icon;
              const isActive = activeFlowStep === idx;
              return (
                <button
                  key={step.id}
                  onClick={() => setActiveFlowStep(idx)}
                  className={`group flex flex-col items-start p-4 rounded-2xl text-left transition-all duration-300 cursor-pointer relative overflow-hidden border ${
                    isActive
                      ? 'bg-[#0b1022] border-indigo-500/70 shadow-[0_0_30px_rgba(99,102,241,0.25)] ring-1 ring-indigo-500/50 scale-[1.02]'
                      : 'bg-[#070b16]/80 border-slate-800/80 hover:border-slate-700 hover:bg-[#0c1224]/80'
                  }`}
                >
                  {/* Active highlight top pill */}
                  {isActive && (
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-cyan-400 via-indigo-500 to-purple-500" />
                  )}

                  <div className="flex items-center justify-between w-full mb-3">
                    <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded-md ${
                      isActive ? 'bg-indigo-500/30 text-indigo-200 border border-indigo-500/40' : 'bg-slate-800/80 text-slate-400'
                    }`}>
                      {step.stepNumber}
                    </span>
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
                      isActive ? 'bg-indigo-500/20 text-cyan-300 border border-indigo-500/40' : 'bg-slate-800/50 text-slate-400 group-hover:text-slate-200'
                    }`}>
                      <StepIcon className="w-4 h-4" />
                    </div>
                  </div>

                  <h3 className={`text-xs sm:text-sm font-bold leading-snug line-clamp-1 ${
                    isActive ? 'text-white' : 'text-slate-300 group-hover:text-white'
                  }`}>
                    {step.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                    {step.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Active Stage Deep-Dive Workbench (Split View) ── */}
        <div className="rounded-3xl bg-[#090e1d]/90 border border-slate-700/80 shadow-[0_20px_60px_rgba(0,0,0,0.6)] backdrop-blur-xl overflow-hidden mb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
            
            {/* Left Detail Column (Col 1-5) */}
            <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between">
              <div>
                {/* Step Pill */}
                <div className="flex items-center gap-2 mb-4">
                  <span className={`text-xs font-mono font-bold px-3 py-1 rounded-full border ${currentFlowStep.badgeColor}`}>
                    {currentFlowStep.badge}
                  </span>
                  <span className="text-xs text-slate-500 font-mono">
                    Phase {currentFlowStep.stepNumber} of 05
                  </span>
                </div>

                {/* Step Title & Description */}
                <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight mb-3">
                  {currentFlowStep.title}
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed mb-6">
                  {currentFlowStep.summary}
                </p>

                {/* Key Highlights Checklist */}
                <div className="space-y-3 mb-6">
                  <h4 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider">
                    Core Capabilities & Features
                  </h4>
                  {currentFlowStep.highlights.map((highlight, hIdx) => (
                    <div key={hIdx} className="flex items-start gap-2.5 text-xs text-slate-300">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{highlight}</span>
                    </div>
                  ))}
                </div>

                {/* Technologies / Models Badges */}
                <div className="pt-2">
                  <h4 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Engineered With
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {currentFlowStep.techStack.map((tech, tIdx) => (
                      <span key={tIdx} className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300">
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Prev / Next Stage Controls */}
              <div className="pt-8 flex items-center justify-between border-t border-slate-800/80 mt-8">
                <button
                  disabled={activeFlowStep === 0}
                  onClick={() => setActiveFlowStep(prev => Math.max(0, prev - 1))}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 disabled:opacity-40 disabled:pointer-events-none transition cursor-pointer"
                >
                  ← Previous Step
                </button>

                <div className="flex items-center gap-1.5">
                  {FLOW_STEPS.map((_, idx) => (
                    <div
                      key={idx}
                      onClick={() => setActiveFlowStep(idx)}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        activeFlowStep === idx ? 'w-6 bg-indigo-500' : 'w-2 bg-slate-700 hover:bg-slate-600'
                      }`}
                    />
                  ))}
                </div>

                <button
                  disabled={activeFlowStep === FLOW_STEPS.length - 1}
                  onClick={() => setActiveFlowStep(prev => Math.min(FLOW_STEPS.length - 1, prev + 1))}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 border border-indigo-500/50 disabled:opacity-40 disabled:pointer-events-none transition flex items-center gap-1.5 cursor-pointer shadow-[0_0_15px_rgba(99,102,241,0.3)]"
                >
                  <span>Next Step</span>
                  <span>→</span>
                </button>
              </div>

            </div>

            {/* Right Live Inspector Column (Col 6-12) */}
            <div className="lg:col-span-7 p-6 sm:p-8 bg-[#050813] flex flex-col justify-between">
              <div>
                {/* Code / Artifact Header Bar */}
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div className="flex gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                      <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                    </div>
                    <span className="text-xs font-mono font-bold text-slate-300 ml-2">
                      {currentFlowStep.sampleTitle}
                    </span>
                  </div>

                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded border font-semibold ${currentFlowStep.badgeColor}`}>
                    {currentFlowStep.sampleBadge}
                  </span>
                </div>

                {/* Simulated Syntax / Code Terminal Container */}
                <div className="relative rounded-2xl bg-[#030610] border border-slate-800/80 p-4 font-mono text-xs text-slate-200 overflow-x-auto shadow-inner max-h-[360px] leading-relaxed select-text">
                  <pre className="whitespace-pre font-mono text-[11px] sm:text-xs text-cyan-300">
                    {currentFlowStep.sampleContent}
                  </pre>
                </div>
              </div>

              {/* Stage Flow Indicator Box */}
              <div className="mt-6 p-4 rounded-2xl bg-gradient-to-r from-indigo-950/40 via-purple-950/30 to-cyan-950/30 border border-indigo-500/20 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-cyan-300 shrink-0">
                    <CurrentFlowIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">
                      Stage {currentFlowStep.stepNumber}: {currentFlowStep.title}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      ⚡ Automated dual-pass synthesis with real-time Draw.io streaming.
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleGoogleSignIn}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 border border-indigo-400/40 transition shrink-0 flex items-center justify-center gap-1.5 shadow-[0_0_15px_rgba(99,102,241,0.3)] cursor-pointer"
                >
                  <span>Try It Free</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

            </div>

          </div>
        </div>

        {/* ── Complete Architectural Flow Diagram (Interactive Node Graph) ── */}
        <div className="rounded-3xl bg-[#060a17]/90 border border-slate-800 p-6 sm:p-10 relative overflow-hidden">
          {/* Subtle grid background */}
          <div className="absolute inset-0 bg-[radial-gradient(#ffffff08_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none" />

          <div className="relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
              <div>
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <Boxes className="w-5 h-5 text-cyan-400" />
                  <span>Full Pipeline Topology & Dataflow</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  How prompts transition across our reasoning compiler, XML synthesizer, and Draw.io canvas
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Zero Latency Vector Graph</span>
              </div>
            </div>

            {/* Connected Node Flow Circuit (Responsive) */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 relative items-center">
              
              {/* Node 1: Input Ingestion */}
              <div
                onClick={() => setActiveFlowStep(0)}
                className={`p-4 rounded-2xl border transition duration-300 cursor-pointer relative ${
                  activeFlowStep === 0
                    ? 'bg-cyan-950/40 border-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.3)] ring-1 ring-cyan-400'
                    : 'bg-[#090e1f] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="text-[10px] font-mono text-cyan-400 font-bold mb-1">01. INGESTION</div>
                <div className="flex items-center gap-2 mb-2">
                  <MessageSquare className="w-4 h-4 text-cyan-300" />
                  <span className="text-xs font-bold text-white">Prompt / SQL</span>
                </div>
                <p className="text-[11px] text-slate-400">User prompts & requirements</p>
              </div>

              {/* Node 2: Neural Reasoning */}
              <div
                onClick={() => setActiveFlowStep(1)}
                className={`p-4 rounded-2xl border transition duration-300 cursor-pointer relative ${
                  activeFlowStep === 1
                    ? 'bg-indigo-950/40 border-indigo-400 shadow-[0_0_20px_rgba(99,102,241,0.3)] ring-1 ring-indigo-400'
                    : 'bg-[#090e1f] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="text-[10px] font-mono text-indigo-400 font-bold mb-1">02. REASONING</div>
                <div className="flex items-center gap-2 mb-2">
                  <Cpu className="w-4 h-4 text-indigo-300" />
                  <span className="text-xs font-bold text-white">Topology Engine</span>
                </div>
                <p className="text-[11px] text-slate-400">Entities, boundaries & paths</p>
              </div>

              {/* Node 3: Draw.io XML Compiler */}
              <div
                onClick={() => setActiveFlowStep(2)}
                className={`p-4 rounded-2xl border transition duration-300 cursor-pointer relative ${
                  activeFlowStep === 2
                    ? 'bg-purple-950/40 border-purple-400 shadow-[0_0_20px_rgba(168,85,247,0.3)] ring-1 ring-purple-400'
                    : 'bg-[#090e1f] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="text-[10px] font-mono text-purple-400 font-bold mb-1">03. COMPILER</div>
                <div className="flex items-center gap-2 mb-2">
                  <Workflow className="w-4 h-4 text-purple-300" />
                  <span className="text-xs font-bold text-white">mxGraph XML</span>
                </div>
                <p className="text-[11px] text-slate-400">Orthogonal wire routing</p>
              </div>

              {/* Node 4: Atlas Draw.io Studio */}
              <div
                onClick={() => setActiveFlowStep(3)}
                className={`p-4 rounded-2xl border transition duration-300 cursor-pointer relative ${
                  activeFlowStep === 3
                    ? 'bg-emerald-950/40 border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.3)] ring-1 ring-emerald-400'
                    : 'bg-[#090e1f] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="text-[10px] font-mono text-emerald-400 font-bold mb-1">04. STUDIO</div>
                <div className="flex items-center gap-2 mb-2">
                  <Wand2 className="w-4 h-4 text-emerald-300" />
                  <span className="text-xs font-bold text-white">Live Canvas & AI</span>
                </div>
                <p className="text-[11px] text-slate-400">Drag-and-drop & chat edits</p>
              </div>

              {/* Node 5: Cloud Vault & Exports */}
              <div
                onClick={() => setActiveFlowStep(4)}
                className={`p-4 rounded-2xl border transition duration-300 cursor-pointer relative ${
                  activeFlowStep === 4
                    ? 'bg-blue-950/40 border-blue-400 shadow-[0_0_20px_rgba(59,130,246,0.3)] ring-1 ring-blue-400'
                    : 'bg-[#090e1f] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="text-[10px] font-mono text-blue-400 font-bold mb-1">05. VAULT & EXPORT</div>
                <div className="flex items-center gap-2 mb-2">
                  <Download className="w-4 h-4 text-blue-300" />
                  <span className="text-xs font-bold text-white">Universal Export</span>
                </div>
                <p className="text-[11px] text-slate-400">PNG, SVG, PDF, .drawio</p>
              </div>

            </div>

          </div>
        </div>

        {/* ── High Impact Bottom Callout ── */}
        <div className="mt-16 rounded-3xl bg-gradient-to-br from-indigo-950/60 via-[#0a0f24] to-purple-950/60 border border-indigo-500/30 p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-8 shadow-[0_20px_60px_rgba(99,102,241,0.15)]">
          <div className="max-w-xl text-center md:text-left">
            <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight mb-2">
              Ready to create your first architecture diagram?
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Start your <strong>24-Hour Free Trial</strong> in 1 click. Zero configuration or credit card required.
            </p>
          </div>

          <button
            onClick={handleGoogleSignIn}
            className="w-full md:w-auto px-8 py-4 rounded-2xl text-base font-bold text-white bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 shadow-[0_0_30px_rgba(99,102,241,0.4)] hover:shadow-[0_0_40px_rgba(99,102,241,0.6)] transition-all duration-300 active:scale-95 cursor-pointer flex items-center justify-center gap-3 shrink-0"
          >
            <span>Launch Diagram AI Free</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>

      </section>

      {/* ── 4. Minimal Footer ── */}
      <footer className="relative z-10 w-full border-t border-white/[0.08] bg-[#02050f]/80 py-8 px-6 sm:px-10 lg:px-16 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 font-mono">
        <div>
          © {new Date().getFullYear()} Diagram AI Studio. All rights reserved.
        </div>
        <div className="flex items-center gap-6">
          <a href="#how-to-use" className="hover:text-slate-300 transition">How It Works</a>
          <a href="#privacy" className="hover:text-slate-300 transition">Privacy</a>
          <a href="#terms" className="hover:text-slate-300 transition">Terms</a>
        </div>
      </footer>

      {/* ── 3. Interactive Live Demo Video / Simulation Modal ── */}
      {showDemoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-xl animate-in fade-in duration-200">
          <div className="relative w-full max-w-3xl rounded-3xl bg-[#090d18] border border-slate-700/80 shadow-[0_25px_70px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col">
            
            {/* Modal Header */}
            <div className="h-14 px-6 border-b border-slate-800 bg-[#0c1020] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-cyan-400">
                  <Terminal className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white">Live AI Architecture Pipeline</h3>
                  <p className="text-[11px] text-slate-400">Natural language to vectorized Draw.io graph</p>
                </div>
              </div>

              <button
                onClick={() => setShowDemoModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6">
              
              {/* Simulated Live Prompt Stream */}
              <div className="p-4 rounded-2xl bg-[#050814] border border-slate-800">
                <div className="flex items-center justify-between text-xs text-slate-400 font-mono mb-2">
                  <span className="flex items-center gap-1.5 text-cyan-400">
                    <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                    <span>Prompt Input</span>
                  </span>
                  <span>42ms LLM Execution</span>
                </div>
                <div className="text-sm text-white font-mono bg-white/[0.03] p-3 rounded-xl border border-white/5">
                  &quot;{currentPreset.prompt}&quot;
                </div>
              </div>

              {/* Dynamic Diagram Generation Pipeline Steps */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
                <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
                  <div className="font-bold text-white mb-1 flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-cyan-400" />
                    <span>1. LLM Reasoning</span>
                  </div>
                  <p className="text-[11px] text-cyan-400/80">Entity parsing & topology extraction</p>
                </div>

                <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-300">
                  <div className="font-bold text-white mb-1 flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-indigo-400" />
                    <span>2. Graph Synthesizer</span>
                  </div>
                  <p className="text-[11px] text-indigo-400/80">Orthogonal wiring & node layout</p>
                </div>

                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                  <div className="font-bold text-white mb-1 flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>3. Draw.io Native XML</span>
                  </div>
                  <p className="text-[11px] text-emerald-400/80">100% editable vector XML output</p>
                </div>
              </div>

              {/* Launch CTA */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-xs text-slate-400">
                  ⚡ Included with every <strong>24-Hour Free Trial</strong>. No credit card required.
                </div>
                <button
                  onClick={handleGoogleSignIn}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-bold text-sm transition shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Start Free in 1-Click</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* Unified Authentication & Registration Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode={authModalMode}
      />

    </div>
  );
}
