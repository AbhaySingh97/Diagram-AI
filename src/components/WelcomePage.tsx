import { useState } from 'react';
import { loginWithGoogle } from '../services/authService';
import { BrandLogo } from './BrandLogo';
import {
  Sparkles,
  Zap,
  FileCode2,
  Lock,
  ArrowRight,
  ShieldCheck,
  FileText,
  Activity,
  CheckCircle2,
  Check
} from 'lucide-react';

export function WelcomePage() {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setError(null);
    const result = await loginWithGoogle();
    if (result.error) {
      setError(result.error);
      setIsSigningIn(false);
    }
  };

  return (
    <div className="relative min-h-screen w-screen bg-[#030712] text-slate-100 flex flex-col lg:flex-row overflow-x-hidden overflow-y-auto font-sans selection:bg-indigo-500 selection:text-white">
      
      {/* ── Dynamic Ambient Mesh Gradients & Cyber Grid ── */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-[20%] -left-[10%] w-[60vw] h-[60vw] rounded-full bg-gradient-to-br from-indigo-600/30 via-violet-600/20 to-transparent blur-[140px] animate-pulse" />
        <div className="absolute -bottom-[20%] -right-[10%] w-[60vw] h-[60vw] rounded-full bg-gradient-to-tl from-cyan-600/25 via-blue-600/15 to-transparent blur-[140px] animate-pulse" style={{ animationDelay: '2s' }} />
        <div className="absolute top-[30%] left-[40%] w-[40vw] h-[40vw] rounded-full bg-purple-600/15 blur-[120px]" />
        
        {/* Subtle Cyber Grid Matrix */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f293715_1px,transparent_1px),linear-gradient(to_bottom,#1f293715_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)]" />
      </div>

      {/* ── Left Showcase: Maximalist Brand & Interactive Architecture Matrix ── */}
      <div className="relative z-10 flex-1 flex flex-col justify-between p-8 sm:p-12 lg:p-16 max-w-4xl">
        {/* Top Brand Header */}
        <div className="flex items-center justify-between">
          <BrandLogo size="lg" animated={true} />
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.05] border border-white/10 backdrop-blur-md text-[11px] font-mono text-cyan-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>v1.2.0 • AI Engine Live</span>
          </div>
        </div>

        {/* Hero Narrative */}
        <div className="my-10 lg:my-14 space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-indigo-500/20 via-violet-500/20 to-cyan-500/20 border border-indigo-500/30 backdrop-blur-xl text-xs font-semibold text-indigo-300 shadow-lg shadow-indigo-500/10">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-spin" style={{ animationDuration: '6s' }} />
            <span>Next-Gen Visual Intelligence for Engineers</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-[1.1] drop-shadow-md">
            Architect Systems at the{' '}
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-indigo-400 to-pink-500">
              Speed of Thought.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-400 max-w-2xl leading-relaxed">
            Convert natural language, SQL schemas, and documents into production-ready, fully connected <strong className="text-slate-200">Draw.io diagrams</strong> with multi-LLM reasoning and server-grade cloud vaults.
          </p>

          {/* Interactive Live Architecture Simulation Card */}
          <div className="relative rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-2xl p-5 shadow-2xl overflow-hidden group hover:border-indigo-500/40 transition-all">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/[0.08] text-xs font-mono">
              <div className="flex items-center gap-2 text-slate-400">
                <Activity className="w-4 h-4 text-cyan-400" />
                <span>Live Vector Graph Pipeline</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">● 42ms Latency</span>
                <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[10px] font-bold">100% Vectorized</span>
              </div>
            </div>

            {/* Simulated Dynamic Architecture Nodes */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs font-mono">
              <div className="p-3 rounded-xl bg-gradient-to-b from-cyan-500/10 to-transparent border border-cyan-500/30 text-cyan-300">
                <div className="font-bold text-white mb-0.5">Prompt / Doc</div>
                <div className="text-[10px] text-cyan-400/80">Input Stream</div>
              </div>
              <div className="p-3 rounded-xl bg-gradient-to-b from-indigo-500/10 to-transparent border border-indigo-500/30 text-indigo-300">
                <div className="font-bold text-white mb-0.5">Neural Reasoner</div>
                <div className="text-[10px] text-indigo-400/80">LLM Topology</div>
              </div>
              <div className="p-3 rounded-xl bg-gradient-to-b from-violet-500/10 to-transparent border border-violet-500/30 text-violet-300">
                <div className="font-bold text-white mb-0.5">Graph Engine</div>
                <div className="text-[10px] text-violet-400/80">Draw.io XML</div>
              </div>
              <div className="p-3 rounded-xl bg-gradient-to-b from-emerald-500/10 to-transparent border border-emerald-500/30 text-emerald-300">
                <div className="font-bold text-white mb-0.5">Cloud Vault</div>
                <div className="text-[10px] text-emerald-400/80">Encrypted Storage</div>
              </div>
            </div>
          </div>

          {/* Feature Bento Showcase Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
            {[
              {
                icon: Zap,
                color: 'text-amber-400 bg-amber-400/10 border-amber-400/20',
                title: 'Multi-LLM Synthesis',
                desc: 'Support for Groq, Google, OpenRouter, and Local LM Studio & Ollama.'
              },
              {
                icon: FileText,
                color: 'text-cyan-400 bg-cyan-400/10 border-cyan-400/20',
                title: 'PDF & Doc Summarizer',
                desc: 'Upload PDFs, Word docs, and schemas for instant visual mapping.'
              },
              {
                icon: FileCode2,
                color: 'text-indigo-400 bg-indigo-400/10 border-indigo-400/20',
                title: '100% Draw.io Native',
                desc: 'Interactive visual canvas with full XML import, export, and editing.'
              },
              {
                icon: ShieldCheck,
                color: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
                title: 'SaaS Cloud Vault',
                desc: 'Server-backed entitlement engine with AES-256 key encryption.'
              }
            ].map(({ icon: Icon, color, title, desc }) => (
              <div
                key={title}
                className="flex items-start gap-3.5 p-4 rounded-2xl bg-white/[0.02] border border-white/[0.07] backdrop-blur-md hover:bg-white/[0.05] hover:border-white/20 transition group"
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white group-hover:text-cyan-300 transition">{title}</h4>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Social Proof Footer */}
        <div className="pt-6 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 font-mono">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-slate-400">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              100,000+ Graphs Generated
            </span>
            <span className="flex items-center gap-1.5 text-slate-400">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              24-Hour Free Trial Included
            </span>
          </div>
          <span>SOC-2 Ready Architecture</span>
        </div>
      </div>

      {/* ── Right Portal: Maximalist Frosted Glass Auth Card ── */}
      <div className="relative z-10 w-full lg:w-[460px] p-6 sm:p-10 lg:p-12 flex items-center justify-center bg-gradient-to-b from-white/[0.02] to-black/40 lg:border-l lg:border-white/[0.08] backdrop-blur-3xl">
        <div className="w-full max-w-md space-y-6">
          
          {/* Card Frame with Holographic Border Glow */}
          <div className="relative rounded-3xl bg-[#0b0f19]/90 border border-white/15 p-8 shadow-2xl backdrop-blur-2xl overflow-hidden">
            {/* Ambient Top Glow Line */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-cyan-500 via-indigo-500 to-pink-500" />

            <div className="text-center mb-8">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-500/30 text-[11px] font-bold uppercase tracking-wider text-indigo-300 mb-3">
                <Sparkles className="w-3 h-3 text-cyan-400" />
                <span>Instant Access</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                Launch Workspace
              </h2>
              <p className="text-xs text-slate-400 mt-1.5">
                Sign in with Google to activate your 24-Hour Free Trial
              </p>
            </div>

            {/* Google Sign-In Primary Action */}
            <button
              onClick={handleGoogleSignIn}
              disabled={isSigningIn}
              className="w-full relative group overflow-hidden flex items-center justify-center gap-3 px-6 py-4 rounded-2xl bg-white hover:bg-slate-50 text-slate-900 font-bold text-sm transition-all duration-200 shadow-xl shadow-indigo-500/10 hover:shadow-indigo-500/25 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {/* Shimmer light effect on hover */}
              <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-black/10 to-transparent" />

              {isSigningIn ? (
                <>
                  <svg className="w-5 h-5 animate-spin text-slate-900" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  <span>Authenticating…</span>
                </>
              ) : (
                <>
                  <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                  </svg>
                  <span>Continue with Google</span>
                  <ArrowRight className="w-4 h-4 text-slate-600 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>

            {/* Error Message */}
            {error && (
              <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs text-center">
                {error}
              </div>
            )}

            {/* Plan Perks Included in Trial */}
            <div className="mt-6 pt-6 border-t border-white/[0.08] space-y-2.5 text-xs text-slate-300">
              <div className="font-semibold text-white text-[11px] uppercase tracking-wider mb-2">
                What's included in your trial:
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Full AI diagram generation with your Groq key</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Interactive Draw.io canvas editor</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Zero setup · No credit card required</span>
              </div>
            </div>

            {/* Security Guarantee */}
            <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-center gap-2 text-[11px] text-slate-500">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>AES-256 Encrypted · Private & Secure</span>
            </div>
          </div>

          <div className="text-center text-xs text-slate-500">
            Powered by Diagram AI & Draw.io • Licensed SaaS Engine
          </div>
        </div>
      </div>
    </div>
  );
}
