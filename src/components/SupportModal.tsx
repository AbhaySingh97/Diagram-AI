import React, { useState } from 'react';
import {
  X,
  Mail,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Headphones,
  Sparkles,
  Clock,
  Send
} from 'lucide-react';
import type { PlanType } from '../types';
import { copyToClipboard } from '../services/shareService';

interface SupportModalProps {
  isOpen: boolean;
  currentPlan: PlanType;
  userEmail?: string | null;
  onClose: () => void;
  onOpenPricing: () => void;
}

const SUPPORT_EMAIL = 'abhaysinghchauhanasc01234@gmail.com';

export const SupportModal: React.FC<SupportModalProps> = ({
  isOpen,
  currentPlan,
  userEmail,
  onClose,
  onOpenPricing,
}) => {
  const [copied, setCopied] = useState(false);
  const [subject, setSubject] = useState('Diagram AI Support & Assistance');
  const [message, setMessage] = useState('');

  if (!isOpen) return null;

  const isPaid = currentPlan !== 'TRIAL';

  const handleCopyEmail = async () => {
    const ok = await copyToClipboard(SUPPORT_EMAIL);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const constructEmailBody = () => {
    const lines = [
      `User Account: ${userEmail || 'Not signed in'}`,
      `Active Plan: ${currentPlan}`,
      `Timestamp: ${new Date().toISOString()}`,
      `----------------------------------------`,
      message ? message : 'Hello Abhay,\n\nI need assistance with Diagram AI:\n\n'
    ];
    return lines.join('\n');
  };

  const handleOpenGmail = () => {
    const body = encodeURIComponent(constructEmailBody());
    const su = encodeURIComponent(subject);
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${SUPPORT_EMAIL}&su=${su}&body=${body}`;
    window.open(gmailUrl, '_blank', 'noopener,noreferrer');
  };

  const handleOpenDefaultMail = () => {
    const body = encodeURIComponent(constructEmailBody());
    const su = encodeURIComponent(subject);
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${su}&body=${body}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in select-none">
      <div className="bg-white dark:bg-[#121214] border border-slate-200 dark:border-[#27272a] rounded-3xl w-full max-w-lg shadow-2xl flex flex-col overflow-hidden text-slate-800 dark:text-[#f5f5f7]">
        
        {/* Header */}
        <div className="h-16 px-6 border-b border-slate-200 dark:border-[#27272a] flex items-center justify-between bg-slate-50/70 dark:bg-[#18181b]/70">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#0071e3] to-indigo-600 flex items-center justify-center text-white shadow-md">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-sm text-slate-900 dark:text-[#f5f5f7]">
                  Customer Support
                </h2>
                {isPaid ? (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-semibold border border-emerald-300 dark:border-emerald-800 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> Priority Active
                  </span>
                ) : (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 font-semibold border border-amber-300 dark:border-amber-800">
                    🔒 Paid Users Only
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-[#a1a1aa]">
                Direct founder & developer support via Gmail
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-400 hover:text-slate-600 dark:hover:text-[#f5f5f7] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5">
          {!isPaid ? (
            /* Locked State for Free Trial Users */
            <div className="text-center py-4 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 mx-auto flex items-center justify-center border border-amber-200 dark:border-amber-900/60 shadow-inner">
                <Headphones className="w-8 h-8" />
              </div>

              <div className="space-y-1.5 max-w-sm mx-auto">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Customer Support is Reserved for Paid Subscribers
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Direct email support, ticket resolution, and diagram debugging are included with any paid plan (starting at just ₹79/month).
                </p>
              </div>

              <div className="bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] rounded-2xl p-4 text-left space-y-2 text-xs">
                <div className="font-semibold text-slate-800 dark:text-[#f5f5f7]">
                  What Paid Support Includes:
                </div>
                <ul className="space-y-1.5 text-slate-600 dark:text-[#a1a1aa] text-[11px]">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Direct 1-on-1 email correspondence with the creator</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Prompt optimization & custom Draw.io XML troubleshooting</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Priority feature requests & rapid bug fixes</span>
                  </li>
                </ul>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  onClick={onClose}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-[#27272a] text-xs font-medium text-slate-600 dark:text-[#a1a1aa] hover:bg-slate-100 dark:hover:bg-[#27272a] transition"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    onClose();
                    onOpenPricing();
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 text-white text-xs font-bold shadow-lg hover:shadow-indigo-500/25 transition flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Upgrade to Unlock (₹79)</span>
                </button>
              </div>
            </div>
          ) : (
            /* Paid User View */
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex items-start gap-3">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div className="text-xs space-y-0.5">
                  <div className="font-semibold text-emerald-800 dark:text-emerald-300">
                    24/7 Priority Support Included
                  </div>
                  <p className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 leading-relaxed">
                    You have an active <strong>{currentPlan}</strong> subscription. Emails from this address receive top-priority response.
                  </p>
                </div>
              </div>

              {/* Email Address Display Card */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] flex items-center justify-between">
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-red-500/10 text-red-500 flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-[#71717a]">
                      Developer Gmail
                    </div>
                    <div className="text-xs font-mono font-medium text-slate-800 dark:text-[#f5f5f7] truncate">
                      {SUPPORT_EMAIL}
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleCopyEmail}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#38383a] bg-white dark:bg-[#27272a] hover:bg-slate-100 dark:hover:bg-[#3f3f46] text-slate-700 dark:text-[#f5f5f7] text-xs flex items-center gap-1.5 transition shrink-0"
                  title="Copy email address"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-emerald-600 font-medium">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              {/* Quick Message Composer */}
              <div className="space-y-2 select-text">
                <label className="text-[11px] font-medium text-slate-600 dark:text-[#a1a1aa]">
                  Subject Line
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] text-slate-800 dark:text-[#f5f5f7] focus:outline-none focus:border-[#0071e3]"
                  placeholder="Enter support subject..."
                />

                <label className="text-[11px] font-medium text-slate-600 dark:text-[#a1a1aa] block pt-1">
                  Message / Issue Details (Optional)
                </label>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] text-slate-800 dark:text-[#f5f5f7] focus:outline-none focus:border-[#0071e3] resize-none"
                  placeholder="Describe your issue, bug report, or feature request..."
                />
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  onClick={handleOpenGmail}
                  className="py-2.5 px-4 rounded-xl bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-semibold shadow-md transition flex items-center justify-center gap-2"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Open in Gmail</span>
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </button>

                <button
                  onClick={handleOpenDefaultMail}
                  className="py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-[#27272a] hover:bg-slate-200 dark:hover:bg-[#3f3f46] text-slate-700 dark:text-[#f5f5f7] text-xs font-semibold border border-slate-200 dark:border-[#38383a] transition flex items-center justify-center gap-2"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Default Mail App</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
