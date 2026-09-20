import React, { useState, useEffect } from 'react';
import { loginWithGoogle } from '../services/authService';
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
  Code2,
  Server,
  Cloud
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

export function WelcomePage() {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [activeStep, setActiveStep] = useState(0);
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
    await handleGoogleSignIn();
  };

  const currentPreset = PRESETS[selectedPresetIdx];
  const SourceIcon = currentPreset.nodes.source.icon;
  const CoreIcon = currentPreset.nodes.core.icon;
  const Target1Icon = currentPreset.nodes.targets[0].icon;
  const Target2Icon = currentPreset.nodes.targets[1].icon;

  return (
    <div
      onMouseMove={handleMouseMove}
      className="relative min-h-screen w-full bg-[#030712] text-slate-100 flex flex-col overflow-x-hidden font-sans selection:bg-indigo-500 selection:text-white"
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
            onClick={handleGoogleSignIn}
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
              v1.2.0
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

    </div>
  );
}
