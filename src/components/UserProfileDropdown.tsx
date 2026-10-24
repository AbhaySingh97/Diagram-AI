import React, { useState, useRef, useEffect } from 'react';
import {
  LogOut,
  FolderKanban,
  ChevronDown,
  Loader2,
  Headphones,
  Crown,
  Sparkles,
  User,
  CreditCard,
  FileText
} from 'lucide-react';
import type { PlanType } from '../types';
import { logoutUser } from '../services/authService';

interface UserProfileDropdownProps {
  user: any | null;
  currentPlan?: PlanType;
  isSyncing?: boolean;
  cloudDiagramCount?: number;
  onOpenCloudDiagrams: () => void;
  onOpenSupport?: () => void;
  onOpenPricing?: () => void;
  onOpenAuth?: (mode?: 'signin' | 'signup') => void;
  onOpenAccount?: (tab?: 'profile' | 'subscription' | 'invoices') => void;
  onLockTrigger?: (featureName: string, requiredPlan: 'BASIC' | 'ENGINEER' | 'PREMIUM') => void;
}

export const UserProfileDropdown: React.FC<UserProfileDropdownProps> = ({
  user,
  currentPlan = 'TRIAL',
  isSyncing = false,
  cloudDiagramCount = 0,
  onOpenCloudDiagrams,
  onOpenSupport,
  onOpenPricing,
  onOpenAuth,
  onOpenAccount,
  onLockTrigger
}) => {
  const [isOpen, setIsOpen] = useState(false);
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

  const handleLogout = async () => {
    setIsOpen(false);
    await logoutUser();
    window.location.reload();
  };

  if (!user) {
    return (
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onOpenAuth ? onOpenAuth('signin') : null}
          className="px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#27272a] transition shadow-xs"
        >
          Sign In
        </button>
        <button
          onClick={() => onOpenAuth ? onOpenAuth('signup') : null}
          className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-xs"
        >
          <Sparkles className="w-3 h-3" />
          <span>Start Free Trial</span>
        </button>
      </div>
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
                {user.displayName || 'User'}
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

          {/* Account Profile & Security */}
          <div className="py-1">
            <button
              onClick={() => {
                setIsOpen(false);
                onOpenAccount?.('profile');
              }}
              className="w-full flex items-center justify-between px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition text-left"
            >
              <div className="flex items-center space-x-2">
                <User className="w-4 h-4 text-indigo-500" />
                <span>Account &amp; Security</span>
              </div>
              <span className="text-[10px] text-slate-400">Profile &amp; Logs</span>
            </button>

            <button
              onClick={() => {
                setIsOpen(false);
                onOpenAccount?.('subscription');
              }}
              className="w-full flex items-center justify-between px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition text-left"
            >
              <div className="flex items-center space-x-2">
                <CreditCard className="w-4 h-4 text-purple-500" />
                <span>Subscription &amp; Quotas</span>
              </div>
              <span className="text-[10px] text-slate-400">Limits &amp; Usage</span>
            </button>

            <button
              onClick={() => {
                setIsOpen(false);
                onOpenAccount?.('invoices');
              }}
              className="w-full flex items-center justify-between px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition text-left"
            >
              <div className="flex items-center space-x-2">
                <FileText className="w-4 h-4 text-blue-500" />
                <span>Invoices &amp; Receipts</span>
              </div>
              <span className="text-[10px] text-slate-400">History</span>
            </button>
          </div>

          <div className="h-px bg-slate-100 dark:bg-[#27272a] my-1" />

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
