import React from 'react';
import { Lock, X, Sparkles, ArrowRight } from 'lucide-react';

interface UpgradePromptModalProps {
  isOpen: boolean;
  featureName: string;
  requiredPlan: 'BASIC' | 'ENGINEER' | 'PREMIUM';
  currentPlan: string;
  onClose: () => void;
  onOpenPricing: () => void;
}

export const UpgradePromptModal: React.FC<UpgradePromptModalProps> = ({
  isOpen,
  featureName,
  requiredPlan,
  currentPlan,
  onClose,
  onOpenPricing
}) => {
  if (!isOpen) return null;

  const getPlanPrice = () => {
    switch (requiredPlan) {
      case 'BASIC': return '₹79/month';
      case 'ENGINEER': return '₹99/month';
      case 'PREMIUM': return '₹149/month';
      default: return '₹79/month';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in select-none">
      <div className="bg-white dark:bg-[#121214] border border-slate-200 dark:border-[#27272a] rounded-3xl w-full max-w-md shadow-2xl p-6 relative overflow-hidden text-center">
        {/* Decorative background glow */}
        <div className="absolute top-[-20%] left-[25%] w-[50%] h-[50%] bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <button onClick={onClose} className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#27272a] transition">
          <X className="w-4 h-4" />
        </button>

        {/* Lock Icon */}
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/30 mx-auto mb-4">
          <Lock className="w-7 h-7 text-white" />
        </div>

        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
          Feature Locked
        </h3>

        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
          <strong className="text-slate-700 dark:text-slate-200">{featureName}</strong> is restricted on your current plan (<span className="uppercase font-semibold text-indigo-600 dark:text-indigo-400">{currentPlan}</span>).
        </p>

        {/* Plan Upgrade Pill */}
        <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/50 mb-6 text-left flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase font-bold text-indigo-600 dark:text-indigo-400">Required Plan</div>
            <div className="font-extrabold text-sm text-slate-900 dark:text-white">{requiredPlan} PLAN</div>
          </div>
          <div className="text-right">
            <div className="font-black text-sm text-indigo-600 dark:text-indigo-400">{getPlanPrice()}</div>
            <div className="text-[10px] text-slate-500">Backend Enforced</div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2">
          <button
            onClick={() => {
              onClose();
              onOpenPricing();
            }}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white transition shadow-md"
          >
            <Sparkles className="w-4 h-4" />
            <span>Upgrade to {requiredPlan} ({getPlanPrice()})</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
