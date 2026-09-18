import { useState } from 'react';
import { loginWithGoogle } from '../services/authService';
import { Sparkles, Cloud, Zap, FileCode2 } from 'lucide-react';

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
    // On success, App.tsx auth listener detects the new user and unmounts this page
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      {/* ── Left Panel: Branding ── */}
      <div className="hidden md:flex md:w-1/2 flex-col items-center justify-center relative bg-[#0a0f1e] overflow-hidden px-12">
        {/* Animated gradient blobs */}
        <div className="absolute top-[-10%] left-[-10%] w-[55%] h-[55%] bg-indigo-600/30 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-violet-600/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
        <div className="absolute top-[40%] right-[5%] w-[30%] h-[30%] bg-cyan-500/10 rounded-full blur-2xl" />

        {/* Grid pattern overlay */}
        <svg className="absolute inset-0 w-full h-full opacity-10" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>

        <div className="relative z-10 flex flex-col items-center text-center max-w-sm">
          {/* Logo icon */}
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-400 flex items-center justify-center shadow-2xl mb-6" style={{ boxShadow: '0 0 60px rgba(99,102,241,0.4)' }}>
            <Sparkles className="w-10 h-10 text-white" strokeWidth={1.5} />
          </div>

          {/* App name */}
          <h1 className="text-4xl font-bold text-white mb-3 tracking-tight">
            Diagram AI
          </h1>

          {/* Tagline */}
          <p className="text-slate-400 text-lg leading-relaxed mb-10">
            Turn plain text into professional diagrams — instantly.
          </p>

          {/* Feature list */}
          <div className="flex flex-col gap-4 text-left w-full">
            {[
              { icon: Zap, label: 'AI-Powered Generation', desc: 'Describe any diagram in plain English' },
              { icon: Cloud, label: 'Cloud Sync & Storage', desc: 'Your diagrams saved and synced automatically' },
              { icon: FileCode2, label: 'Draw.io Compatible', desc: 'Export and open in any Draw.io tool' },
            ].map(({ icon: Icon, label, desc }) => (
              <div key={label} className="flex items-start gap-3">
                <div className="mt-0.5 w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4 text-indigo-300" />
                </div>
                <div>
                  <div className="text-white font-medium text-sm">{label}</div>
                  <div className="text-slate-500 text-xs mt-0.5">{desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom note */}
        <div className="absolute bottom-6 left-0 right-0 flex justify-center">
          <div className="flex items-center gap-1.5 text-slate-600 text-xs">
            <span>✓ Free to use · No credit card required</span>
          </div>
        </div>
      </div>

      {/* ── Right Panel: Auth Card ── */}
      <div className="flex flex-1 items-center justify-center bg-slate-50 dark:bg-[#0d0d0f] px-6">
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="flex md:hidden flex-col items-center mb-8">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-400 flex items-center justify-center shadow-xl mb-3">
              <Sparkles className="w-7 h-7 text-white" strokeWidth={1.5} />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Diagram AI</h1>
          </div>

          {/* Card */}
          <div className="bg-white dark:bg-[#1c1c1e] rounded-2xl shadow-xl border border-slate-100 dark:border-[#2c2c2e] p-8">
            <div className="mb-7 text-center">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-1.5">
                Welcome
              </h2>
              <p className="text-slate-500 dark:text-slate-400 text-sm">
                Sign in to create and save your diagrams
              </p>
            </div>

            {/* Google Sign-In Button */}
            <button
              onClick={handleGoogleSignIn}
              disabled={isSigningIn}
              className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl border border-slate-200 dark:border-[#38383a] bg-white dark:bg-[#2c2c2e] hover:bg-slate-50 dark:hover:bg-[#3a3a3c] text-slate-700 dark:text-[#f5f5f7] font-medium text-sm transition-all shadow-sm hover:shadow-md active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSigningIn ? (
                <>
                  <svg className="w-5 h-5 animate-spin text-slate-400" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  <span>Signing in…</span>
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
                </>
              )}
            </button>

            {/* Error message */}
            {error && (
              <div className="mt-4 px-3 py-2.5 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/40 text-red-600 dark:text-red-400 text-xs text-center">
                {error}
              </div>
            )}

            <p className="mt-6 text-center text-xs text-slate-400 dark:text-slate-600 leading-relaxed">
              Your diagrams are private and only visible to you.
            </p>
          </div>

          <p className="mt-5 text-center text-xs text-slate-400 dark:text-slate-600">
            Powered by AI · Built with Draw.io
          </p>
        </div>
      </div>
    </div>
  );
}
