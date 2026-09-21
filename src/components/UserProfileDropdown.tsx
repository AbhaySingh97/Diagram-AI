import React, { useState, useRef, useEffect } from 'react';
import type { User } from 'firebase/auth';
import {
  LogOut,
  FolderKanban,
  ChevronDown,
  Loader2,
  Headphones,
  Crown,
  Sparkles
} from 'lucide-react';
import type { PlanType } from '../types';
import { loginWithGoogle, logoutUser } from '../services/authService';

interface UserProfileDropdownProps {
  user: User | null;
  currentPlan?: PlanType;
  isSyncing?: boolean;
  cloudDiagramCount?: number;
  onOpenCloudDiagrams: () => void;
  onOpenSupport?: () => void;
  onOpenPricing?: () => void;
  onLockTrigger?: (featureName: string, requiredPlan: 'BASIC' | 'ENGINEER' | 'PREMIUM') => void;
  onAuthError?: (error: string) => void;
}

export const UserProfileDropdown: React.FC<UserProfileDropdownProps> = ({
  user,
  currentPlan = 'TRIAL',
  isSyncing = false,
  cloudDiagramCount = 0,
  onOpenCloudDiagrams,
  onOpenSupport,
  onOpenPricing,
  onLockTrigger,
  onAuthError
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    const { error } = await loginWithGoogle();
    setIsLoggingIn(false);

    if (error) {
      if (onAuthError) {
        onAuthError(error);
      } else {
        alert(error);
      }
    }
  };

  const handleLogout = async () => {
    setIsOpen(false);
    await logoutUser();
    window.location.reload();
  };

  // Google Brand SVG Icon
  const GoogleGIcon = () => (
    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );

  if (!user) {
    return (
      <button
        onClick={handleLogin}
        disabled={isLoggingIn}
        className="flex items-center space-x-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#27272a] transition shadow-xs"
        title="Sign in with Google"
      >
        {isLoggingIn ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0071e3]" />
            <span className="hidden sm:inline">Signing in...</span>
          </>
        ) : (
          <>
            <GoogleGIcon />
            <span className="hidden sm:inline">Sign In</span>
          </>
        )}
      </button>
    );
  }

  const getPlanBadgeClass = () => {
    switch (currentPlan) {
      case 'PREMIUM':
        return 'bg-gradient-to-r from-amber-500 to-orange-500 text-white';
      case 'ENGINEER':
        return 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white';
      case 'BASIC':
        return 'bg-indigo-600 text-white';
      default:
        return 'bg-slate-100 dark:bg-[#27272a] text-slate-600 dark:text-[#a1a1aa] border border-slate-200 dark:border-[#38383a]';
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-1.5 p-1 pl-1.5 pr-2 rounded-full bg-white dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-[#27272a] border border-slate-200 dark:border-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition"
        title={`Signed in as ${user.displayName || user.email}`}
      >
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt={user.displayName || 'User'}
            className="w-5 h-5 rounded-full object-cover border border-slate-300 dark:border-[#3f3f46]"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="w-5 h-5 rounded-full bg-[#0071e3] text-white text-[10px] font-semibold flex items-center justify-center">
            {(user.displayName || user.email || 'U')[0].toUpperCase()}
          </div>
        )}

        {isSyncing ? (
          <Loader2 className="w-3 h-3 text-[#0071e3] animate-spin shrink-0" />
        ) : (
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" title="Cloud Sync Active" />
        )}

        <ChevronDown className="w-3 h-3 text-slate-400" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-64 bg-white dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] rounded-xl shadow-2xl py-2 z-50 text-xs animate-in fade-in zoom-in-95">
          {/* User Header & Plan Tag */}
          <div className="px-3.5 py-2 border-b border-slate-100 dark:border-[#27272a] space-y-1">
            <div className="flex items-center justify-between">
              <div className="font-semibold text-slate-800 dark:text-[#f5f5f7] truncate max-w-[150px]">
                {user.displayName || 'Google User'}
              </div>
              <span className={`text-[9.5px] font-bold px-1.5 py-0.2 rounded uppercase tracking-wider ${getPlanBadgeClass()}`}>
                {currentPlan}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 dark:text-[#a1a1aa] font-mono truncate">
              {user.email}
            </div>

            {onOpenPricing && (
              <button
                onClick={() => {
                  setIsOpen(false);
                  onOpenPricing();
                }}
                className="w-full mt-1 flex items-center justify-center gap-1.5 py-1 px-2 rounded-md bg-slate-50 dark:bg-[#27272a] hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-slate-200 dark:border-[#38383a] text-[11px] font-medium transition"
              >
                {currentPlan === 'PREMIUM' ? (
                  <>
                    <Crown className="w-3 h-3 text-amber-500" />
                    <span>Manage Subscription</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3 h-3 text-indigo-500" />
                    <span>Upgrade Plan &amp; Features</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Cloud Storage & Services */}
          <div className="py-1">
            <button
              onClick={() => {
                setIsOpen(false);
                if (currentPlan === 'TRIAL') {
                  onLockTrigger?.('My Cloud Diagrams Vault & Cloud Sync', 'PREMIUM');
                  return;
                }
                onOpenCloudDiagrams();
              }}
              className="w-full flex items-center justify-between px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition"
            >
              <div className="flex items-center space-x-2">
                <FolderKanban className="w-4 h-4 text-[#0071e3]" />
                <span>My Cloud Diagrams</span>
              </div>
              {currentPlan === 'TRIAL' ? (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 font-medium">
                  🔒 Paid
                </span>
              ) : (
                cloudDiagramCount > 0 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 font-mono font-bold">
                    {cloudDiagramCount}
                  </span>
                )
              )}
            </button>

            {/* Customer Support */}
            <button
              onClick={() => {
                setIsOpen(false);
                if (currentPlan === 'TRIAL') {
                  onLockTrigger?.('Dedicated Customer Support & Helpdesk', 'BASIC');
                  return;
                }
                onOpenSupport?.();
              }}
              className="w-full flex items-center justify-between px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition"
            >
              <div className="flex items-center space-x-2">
                <Headphones className="w-4 h-4 text-indigo-500" />
                <span>Customer Support</span>
              </div>
              {currentPlan === 'TRIAL' ? (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 font-medium">
                  🔒 Paid
                </span>
              ) : (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-medium">
                  Priority
                </span>
              )}
            </button>
          </div>

          <div className="h-px bg-slate-100 dark:bg-[#27272a] my-1" />

          {/* Sign Out */}
          <button
            onClick={handleLogout}
            className="w-full flex items-center space-x-2 px-3.5 py-2 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 transition text-left"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      )}
    </div>
  );
};
