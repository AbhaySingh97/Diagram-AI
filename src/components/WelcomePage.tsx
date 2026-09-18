import React, { useState } from 'react';
import { loginWithGoogle } from '../services/authService';
import {
  Sparkles,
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
  Wrench,
  ChevronRight,
  Plus,
  MousePointer2,
  Square,
  Circle,
  Grid,
  X
} from 'lucide-react';

export function WelcomePage() {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [showDemoModal, setShowDemoModal] = useState(false);

  // Cycle animated active state across architecture nodes
  React.useEffect(() => {
    const timer = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % 4);
    }, 2200);
    return () => clearInterval(timer);
  }, []);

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

  return (
    <div className="relative min-h-screen w-full bg-[#050811] text-slate-100 flex flex-col overflow-x-hidden font-sans selection:bg-indigo-500 selection:text-white">
      
      {/* ── Background Ambient Lighting & Gradients ── */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        {/* Top Center-Right Indigo Spotlight */}
        <div className="absolute -top-[10%] right-[20%] w-[45vw] h-[45vw] rounded-full bg-gradient-to-br from-indigo-600/15 via-violet-600/10 to-transparent blur-[140px]" />
        
        {/* Bottom Left Blue Glow behind canvas */}
        <div className="absolute bottom-[5%] left-[5%] w-[40vw] h-[40vw] rounded-full bg-gradient-to-tr from-blue-600/15 via-cyan-600/10 to-transparent blur-[130px]" />

        {/* Bottom Right Glowing Light Ribbon Accent */}
        <div className="absolute -bottom-20 -right-20 w-96 h-96 rounded-full bg-gradient-to-tl from-cyan-500/20 via-indigo-600/20 to-transparent blur-3xl opacity-60 pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-[420px] h-[220px] bg-[radial-gradient(ellipse_at_bottom_right,_var(--tw-gradient-stops))] from-blue-500/25 via-indigo-500/10 to-transparent blur-2xl pointer-events-none" />
      </div>

      {/* ── 1. Top Navigation Bar ── */}
      <header className="relative z-20 h-20 w-full px-6 sm:px-10 lg:px-16 flex items-center justify-between border-b border-white/[0.06] bg-[#050811]/70 backdrop-blur-xl">
        
        {/* Brand Logo & Name */}
        <div className="flex items-center gap-3 select-none">
          <div className="w-10 h-10 rounded-xl bg-[#090e1a] border border-indigo-500/30 shadow-[0_0_15px_rgba(99,102,241,0.25)] flex items-center justify-center relative overflow-hidden group">
            {/* Ambient inner glow */}
            <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/20 via-indigo-500/30 to-violet-500/20" />
            
            {/* Custom 3D isometric neural network cube icon */}
            <svg viewBox="0 0 40 40" className="w-6 h-6 text-white relative z-10" fill="none">
              {/* Outer nodes */}
              <circle cx="8" cy="8" r="2.5" fill="#38bdf8" />
              <circle cx="32" cy="8" r="2.5" fill="#818cf8" />
              <circle cx="32" cy="32" r="2.5" fill="#c084fc" />
              <circle cx="8" cy="32" r="2.5" fill="#38bdf8" />
              
              {/* Center Core node */}
              <circle cx="20" cy="20" r="3.5" fill="#ffffff" />
              <circle cx="20" cy="20" r="6" stroke="#818cf8" strokeWidth="1" strokeDasharray="2 2" />

              {/* Connecting neural paths */}
              <path d="M8 8 L20 20 L32 8" stroke="#818cf8" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M8 32 L20 20 L32 32" stroke="#818cf8" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M8 8 L8 32 M32 8 L32 32" stroke="#38bdf8" strokeWidth="1" strokeDasharray="2 2" opacity="0.6" />
            </svg>
          </div>

          <div className="flex flex-col">
            <span className="text-lg font-black tracking-tight text-white font-sans">
              Diagram AI
            </span>
            <span className="text-[9px] font-mono tracking-widest text-[#818cf8] uppercase font-bold">
              NEURAL ARCHITECTURE STUDIO
            </span>
          </div>
        </div>

        {/* Center Nav Links */}
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
          <a href="#product" className="hover:text-white transition">Product</a>
          <a href="#solutions" className="hover:text-white transition">Solutions</a>
          <a href="#resources" className="hover:text-white transition">Resources</a>
          <a href="#pricing" className="hover:text-white transition">Pricing</a>
          <a href="#enterprise" className="hover:text-white transition">Enterprise</a>
        </nav>

        {/* Right Nav Actions */}
        <div className="flex items-center gap-5">
          <button
            onClick={handleGoogleSignIn}
            className="text-sm font-medium text-slate-200 hover:text-white transition"
          >
            Sign in
          </button>
          <button
            onClick={handleGoogleSignIn}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#4f46e5] to-[#6366f1] hover:from-[#4338ca] hover:to-[#4f46e5] shadow-lg shadow-indigo-500/25 transition active:scale-95"
          >
            Get Started
          </button>
        </div>
      </header>

      {/* ── 2. Main Hero Section (2-Column Grid) ── */}
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-6 sm:px-10 lg:px-12 pt-8 pb-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        
        {/* ── Left Column: Headline, CTAs & App Preview (Col 1-7) ── */}
        <div className="lg:col-span-7 flex flex-col justify-start pt-2">
          
          {/* Top Announcement Badge */}
          <div className="inline-flex items-center gap-2.5 px-3 py-1 rounded-full bg-[#0b101d] border border-slate-700/60 backdrop-blur-md w-fit mb-6 hover:border-indigo-500/50 transition cursor-pointer">
            <span className="px-2 py-0.5 rounded-full bg-[#4f46e5]/30 text-[#818cf8] text-[11px] font-mono font-semibold">
              v1.2.0
            </span>
            <div className="flex items-center gap-1.5 text-xs text-cyan-300 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#22d3ee] shadow-[0_0_8px_#22d3ee] animate-pulse" />
              <span>Now in AI Engine Live</span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
          </div>

          {/* Main Headline */}
          <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-black tracking-tight text-white leading-[1.12] mb-5">
            Architect Systems <br />
            at the <span className="text-[#c084fc]">Speed</span> <span className="text-[#38bdf8]">of Thought.</span>
          </h1>

          {/* Subtitle Description */}
          <p className="text-sm sm:text-base text-slate-400 leading-relaxed max-w-xl mb-8">
            Convert natural language, SQL schemas, and documents into production-ready, fully connected Draw.io diagrams with multi-LLM reasoning and secure cloud vaults.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-wrap items-center gap-4 mb-8">
            <button
              onClick={handleGoogleSignIn}
              className="px-6 py-3.5 rounded-xl text-sm font-semibold text-white bg-[#3b82f6] hover:bg-[#2563eb] shadow-lg shadow-blue-500/25 flex items-center gap-2 transition active:scale-95 cursor-pointer"
            >
              <span>Start Building Free</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => setShowDemoModal(true)}
              className="px-5 py-3.5 rounded-xl text-sm font-medium text-white bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] flex items-center gap-2.5 transition active:scale-95 cursor-pointer"
            >
              <div className="w-5 h-5 rounded-full bg-white flex items-center justify-center text-slate-900 shadow-xs">
                <Play className="w-2.5 h-2.5 fill-slate-900 ml-0.5" />
              </div>
              <span>Watch Demo</span>
            </button>
          </div>

          {/* Trust Badges */}
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-300 font-medium mb-10">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full border border-cyan-400/60 flex items-center justify-center text-cyan-400">
                <Check className="w-2.5 h-2.5" />
              </div>
              <span>No credit card required</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full border border-cyan-400/60 flex items-center justify-center text-cyan-400">
                <span className="text-[10px] font-bold">⚡</span>
              </div>
              <span>Setup in seconds</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full border border-cyan-400/60 flex items-center justify-center text-cyan-400">
                <span className="text-[10px] font-bold">🛡️</span>
              </div>
              <span>Trusted by engineers worldwide</span>
            </div>
          </div>

          {/* ── App Workspace / Canvas UI Mockup ── */}
          <div className="relative rounded-2xl bg-[#090d16] border border-slate-800 shadow-[0_20px_50px_rgba(0,0,0,0.6)] overflow-hidden transition-all duration-300 hover:border-slate-700">
            
            {/* Window Top Bar */}
            <div className="h-11 px-4 border-b border-slate-800 bg-[#0c101b] flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5">
                <div className="w-4 h-4 rounded-md bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-ping" />
                </div>
                <span className="font-bold text-white text-xs">Diagram AI</span>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-slate-300 text-xs font-medium">Untitled Diagram</span>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-mono">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse" />
                  <span>Live Engine</span>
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
                  A
                </div>
              </div>
            </div>

            {/* Window Body (Sidebar + Node Canvas) */}
            <div className="flex h-64 bg-[#060911]">
              
              {/* Left Mini Sidebar */}
              <div className="w-36 border-r border-slate-800/80 bg-[#070a12] p-2.5 flex flex-col justify-between select-none">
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
                      <Sparkles className="w-3 h-3 text-cyan-400 animate-spin" style={{ animationDuration: '6s' }} />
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
              <div className="flex-1 relative bg-[radial-gradient(#ffffff12_1px,transparent_1px)] [background-size:14px_14px] p-6 flex items-center justify-center overflow-hidden">
                
                {/* SVG Connections Canvas with Moving Laser Flows */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none" xmlns="http://www.w3.org/2000/svg">
                  {/* Base Background Track 1 */}
                  <path
                    d="M 120 70 L 120 120"
                    stroke="#1e293b"
                    strokeWidth="2"
                    fill="none"
                  />
                  {/* Glowing Animated Laser Track 1 */}
                  <path
                    d="M 120 70 L 120 120"
                    stroke="#38bdf8"
                    strokeWidth="2"
                    className="animate-laser"
                    fill="none"
                  />

                  {/* Base Background Track 2 */}
                  <path
                    d="M 190 145 L 235 145 L 235 85 L 260 85"
                    stroke="#1e293b"
                    strokeWidth="2"
                    fill="none"
                  />
                  {/* Glowing Animated Laser Track 2 */}
                  <path
                    d="M 190 145 L 235 145 L 235 85 L 260 85"
                    stroke="#818cf8"
                    strokeWidth="2"
                    className="animate-laser"
                    fill="none"
                  />

                  {/* Base Background Track 3 */}
                  <path
                    d="M 190 145 L 235 145 L 235 200 L 260 200"
                    stroke="#1e293b"
                    strokeWidth="2"
                    fill="none"
                  />
                  {/* Glowing Animated Laser Track 3 */}
                  <path
                    d="M 190 145 L 235 145 L 235 200 L 260 200"
                    stroke="#34d399"
                    strokeWidth="2"
                    className="animate-laser-fast"
                    fill="none"
                  />
                </svg>

                {/* Architecture Nodes with Live Pulse State */}
                <div className="relative w-full h-full flex items-center justify-between px-4 z-10">
                  
                  {/* Left Column Nodes */}
                  <div className="flex flex-col gap-10">
                    {/* Node 1: User Request */}
                    <div className={`px-3 py-2 rounded-xl bg-[#0c1527] border transition-all duration-300 text-[11px] font-medium text-slate-200 flex items-center gap-2 shadow-lg ${
                      activeStep === 0
                        ? 'border-cyan-400 ring-2 ring-cyan-400/20 shadow-[0_0_15px_rgba(56,189,248,0.3)] scale-105'
                        : 'border-blue-500/40'
                    }`}>
                      <User className={`w-3.5 h-3.5 ${activeStep === 0 ? 'text-cyan-300' : 'text-blue-400'}`} />
                      <span>User Request</span>
                    </div>

                    {/* Node 2: AI Orchestrator */}
                    <div className={`px-3.5 py-2.5 rounded-xl bg-[#14122e] border transition-all duration-300 text-[11px] font-bold text-white flex items-center gap-2 shadow-lg ${
                      activeStep === 1
                        ? 'border-indigo-400 ring-2 ring-indigo-400/30 shadow-[0_0_20px_rgba(99,102,241,0.4)] scale-105'
                        : 'border-indigo-500/60 shadow-[0_0_15px_rgba(99,102,241,0.2)]'
                    }`}>
                      <Cpu className={`w-4 h-4 ${activeStep === 1 ? 'text-pink-300' : 'text-indigo-400'}`} />
                      <span>AI Orchestrator</span>
                    </div>
                  </div>

                  {/* Right Column Nodes */}
                  <div className="flex flex-col gap-12">
                    {/* Node 3: LLM Router */}
                    <div className={`px-3.5 py-2 rounded-xl bg-[#0d1322] border transition-all duration-300 text-[11px] font-medium text-slate-300 flex items-center gap-2 shadow-md ${
                      activeStep === 2
                        ? 'border-cyan-400 ring-2 ring-cyan-400/20 shadow-[0_0_15px_rgba(56,189,248,0.3)] scale-105 text-white'
                        : 'border-slate-700/80'
                    }`}>
                      <Wrench className={`w-3.5 h-3.5 ${activeStep === 2 ? 'text-cyan-300' : 'text-cyan-400'}`} />
                      <span>LLM Router</span>
                    </div>

                    {/* Node 4: Vector Store */}
                    <div className={`px-3.5 py-2 rounded-xl bg-[#0d1322] border transition-all duration-300 text-[11px] font-medium text-slate-300 flex items-center gap-2 shadow-md ${
                      activeStep === 3
                        ? 'border-emerald-400 ring-2 ring-emerald-400/20 shadow-[0_0_15px_rgba(52,211,153,0.3)] scale-105 text-white'
                        : 'border-slate-700/80'
                    }`}>
                      <Database className={`w-3.5 h-3.5 ${activeStep === 3 ? 'text-emerald-300' : 'text-emerald-400'}`} />
                      <span>Vector Store</span>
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
          <div className="rounded-3xl bg-[#0b0f1a]/95 border border-slate-800/90 backdrop-blur-2xl p-7 sm:p-8 shadow-2xl relative overflow-hidden">
            
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Get instant access
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Sign in with Google to activate your 24-hour free trial.
            </p>

            {/* Google Sign-in Primary Button */}
            <button
              onClick={handleGoogleSignIn}
              disabled={isSigningIn}
              className="w-full mt-6 py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-800 font-semibold text-sm flex items-center justify-center gap-3 transition shadow-md hover:shadow-lg active:scale-98 disabled:opacity-60 cursor-pointer"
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
                className="w-full px-4 py-3 rounded-xl bg-[#060911] border border-slate-700/80 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition"
              />

              <button
                type="submit"
                disabled={isSigningIn}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] hover:from-[#4338ca] hover:to-[#6d28d9] text-white font-semibold text-sm transition shadow-lg shadow-indigo-500/20 active:scale-98 cursor-pointer"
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
          <div className="space-y-4 pt-2">
            
            {/* Feature 1: AI-Powered Diagram Generation */}
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-cyan-400 shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">AI-Powered Diagram Generation</h4>
                <p className="text-xs text-slate-400 mt-0.5">From prompts, docs, or SQL schemas</p>
              </div>
            </div>

            {/* Feature 2: Multi-LLM Reasoning */}
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Multi-LLM Reasoning</h4>
                <p className="text-xs text-slate-400 mt-0.5">Supports OpenAI, Google, Anthropic & more</p>
              </div>
            </div>

            {/* Feature 3: Secure Cloud Vault */}
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Secure Cloud Vault</h4>
                <p className="text-xs text-slate-400 mt-0.5">Store, version and collaborate with confidence</p>
              </div>
            </div>

            {/* Feature 4: Export Anywhere */}
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Export Anywhere</h4>
                <p className="text-xs text-slate-400 mt-0.5">Draw.io, PNG, SVG and more</p>
              </div>
            </div>

          </div>

        </div>

      </main>

      {/* ── 3. Interactive Live Demo Video / Simulation Modal ── */}
      {showDemoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-3xl rounded-3xl bg-[#090d16] border border-slate-700/80 shadow-2xl overflow-hidden flex flex-col">
            
            {/* Modal Header */}
            <div className="h-14 px-6 border-b border-slate-800 bg-[#0c101b] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-cyan-400">
                  <Sparkles className="w-4 h-4 animate-spin" style={{ animationDuration: '6s' }} />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white">Live AI Architecture Pipeline</h3>
                  <p className="text-[11px] text-slate-400">Natural language to vectorized Draw.io graph</p>
                </div>
              </div>

              <button
                onClick={() => setShowDemoModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6">
              
              {/* Simulated Live Prompt Stream */}
              <div className="p-4 rounded-2xl bg-[#050811] border border-slate-800">
                <div className="flex items-center justify-between text-xs text-slate-400 font-mono mb-2">
                  <span className="flex items-center gap-1.5 text-cyan-400">
                    <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                    <span>Prompt Input</span>
                  </span>
                  <span>42ms LLM Execution</span>
                </div>
                <div className="text-sm text-white font-mono bg-white/[0.03] p-3 rounded-xl border border-white/5">
                  &quot;Design a resilient microservices architecture for an AI search platform with FastAPI gateway, Redis cache, Qdrant vector database, and async Celery workers.&quot;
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
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-semibold text-sm transition shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 cursor-pointer"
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

