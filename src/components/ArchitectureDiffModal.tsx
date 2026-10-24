import React, { useState, useMemo } from 'react';
import {
  X,
  GitCompare,
  PlusCircle,
  MinusCircle,
  AlertTriangle,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Check
} from 'lucide-react';
import { computeArchitectureDiff, type ArchitectureDiffReport } from '../services/architectureDiffService';

interface ArchitectureDiffModalProps {
  isOpen: boolean;
  onClose: () => void;
  baselineXml: string;
  proposedXml: string;
  onApprove: (approvedXml: string) => void;
  onReject?: () => void;
}

export const ArchitectureDiffModal: React.FC<ArchitectureDiffModalProps> = ({
  isOpen,
  onClose,
  baselineXml,
  proposedXml,
  onApprove,
  onReject
}) => {
  const [activeTab, setActiveTab] = useState<'changes' | 'risk' | 'xml'>('changes');

  const diffReport: ArchitectureDiffReport = useMemo(() => {
    return computeArchitectureDiff(baselineXml, proposedXml);
  }, [baselineXml, proposedXml]);

  if (!isOpen) return null;

  const totalChanges =
    diffReport.addedNodes.length +
    diffReport.removedNodes.length +
    diffReport.modifiedNodes.length +
    diffReport.addedEdges.length +
    diffReport.removedEdges.length;

  const getRiskColor = (score: number) => {
    if (score >= 60) return 'text-rose-500 bg-rose-500/10 border-rose-500/30';
    if (score >= 30) return 'text-amber-500 bg-amber-500/10 border-amber-500/30';
    return 'text-emerald-500 bg-emerald-500/10 border-emerald-500/30';
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-white dark:bg-[#111114] border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Top Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between bg-slate-50 dark:bg-zinc-900/60">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-xl bg-indigo-600/10 border border-indigo-600/30 text-indigo-600 dark:text-indigo-400">
              <GitCompare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Architecture Change Review &amp; Drift Diff</span>
                <span className="text-xs px-2 py-0.5 rounded-full font-mono bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300">
                  {totalChanges} Changes
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Review topological and component modifications before applying AI suggestions to your living canvas.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-zinc-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Change Metrics Bar */}
        <div className="px-6 py-3 border-b border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#111114] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
              <PlusCircle className="w-3.5 h-3.5" />
              <span>+{diffReport.addedNodes.length} Added</span>
            </span>

            <span className="flex items-center gap-1.5 font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-lg border border-rose-500/20">
              <MinusCircle className="w-3.5 h-3.5" />
              <span>-{diffReport.removedNodes.length} Removed</span>
            </span>

            <span className="flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>~{diffReport.modifiedNodes.length} Modified</span>
            </span>

            <span className="text-slate-400 font-mono text-[11px]">
              Routes: +{diffReport.addedEdges.length} / -{diffReport.removedEdges.length}
            </span>
          </div>

          <div className={`px-2.5 py-1 rounded-lg border font-mono font-bold text-xs flex items-center gap-1.5 ${getRiskColor(diffReport.driftRiskScore)}`}>
            {diffReport.driftRiskScore >= 50 ? <ShieldAlert className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
            <span>Drift Risk: {diffReport.driftRiskScore}/100</span>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 dark:border-zinc-800 px-6 gap-2 bg-slate-50/50 dark:bg-zinc-900/20 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('changes')}
            className={`py-2.5 px-3 border-b-2 transition ${
              activeTab === 'changes'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400'
            }`}
          >
            Itemized Graph Diff ({diffReport.addedNodes.length + diffReport.removedNodes.length + diffReport.modifiedNodes.length})
          </button>

          <button
            onClick={() => setActiveTab('risk')}
            className={`py-2.5 px-3 border-b-2 transition ${
              activeTab === 'risk'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400'
            }`}
          >
            Risk &amp; Security Impact ({diffReport.riskSummary.length})
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* TAB 1: CHANGES LIST */}
          {activeTab === 'changes' && (
            <div className="space-y-4">
              {/* Added Components */}
              {diffReport.addedNodes.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <PlusCircle className="w-4 h-4" />
                    <span>Added Components ({diffReport.addedNodes.length})</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {diffReport.addedNodes.map((node) => (
                      <div
                        key={node.id}
                        className="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 flex items-start gap-3"
                      >
                        <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold shrink-0">
                          <PlusCircle className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {node.label}
                          </div>
                          <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                            {node.details}
                          </div>
                          {node.tier && (
                            <span className="inline-block mt-1 text-[9px] uppercase px-1.5 py-0.2 rounded font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">
                              Tier: {node.tier}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Removed Components */}
              {diffReport.removedNodes.length > 0 && (
                <div className="space-y-2 pt-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                    <MinusCircle className="w-4 h-4" />
                    <span>Removed Components ({diffReport.removedNodes.length})</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {diffReport.removedNodes.map((node) => (
                      <div
                        key={node.id}
                        className="p-3 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 flex items-start gap-3"
                      >
                        <div className="p-1.5 rounded-lg bg-rose-500/20 text-rose-600 dark:text-rose-400 font-bold shrink-0">
                          <MinusCircle className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate line-through opacity-80">
                            {node.label}
                          </div>
                          <div className="text-[11px] text-rose-700 dark:text-rose-400">
                            {node.details}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Modified Components */}
              {diffReport.modifiedNodes.length > 0 && (
                <div className="space-y-2 pt-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Modified Components ({diffReport.modifiedNodes.length})</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {diffReport.modifiedNodes.map((node) => (
                      <div
                        key={node.id}
                        className="p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 flex items-start gap-3"
                      >
                        <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold shrink-0">
                          <AlertTriangle className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {node.label}
                          </div>
                          <div className="text-[11px] text-amber-700 dark:text-amber-400">
                            {node.details}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Edge Route Changes */}
              {(diffReport.addedEdges.length > 0 || diffReport.removedEdges.length > 0) && (
                <div className="space-y-2 pt-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 flex items-center gap-1.5">
                    <Layers className="w-4 h-4" />
                    <span>Routing &amp; Connection Delta</span>
                  </h3>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-900/50 border border-slate-200 dark:border-zinc-800 text-xs space-y-1.5">
                    {diffReport.addedEdges.slice(0, 5).map((e) => (
                      <div key={e.id} className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                        <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Connected <strong>{e.source}</strong> ➔ <strong>{e.target}</strong></span>
                      </div>
                    ))}
                    {diffReport.removedEdges.slice(0, 5).map((e) => (
                      <div key={e.id} className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                        <MinusCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Severed <strong>{e.source}</strong> ➔ <strong>{e.target}</strong></span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {totalChanges === 0 && (
                <div className="py-12 text-center text-slate-400 italic">
                  No structural changes detected between baseline and proposed diagrams.
                </div>
              )}
            </div>
          )}

          {/* TAB 2: RISK & SECURITY IMPACT */}
          {activeTab === 'risk' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-900/50 border border-slate-200 dark:border-zinc-800 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-indigo-500" />
                  <span>Architecture Governance &amp; Threat Invariant Assessment</span>
                </h3>
                <div className="space-y-2">
                  {diffReport.riskSummary.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs leading-relaxed text-slate-700 dark:text-zinc-200"
                    >
                      {item}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/60 flex items-center justify-between">
          <button
            onClick={() => {
              onReject?.();
              onClose();
            }}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
          >
            Reject Changes
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-500 dark:text-zinc-400 hover:underline"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                onApprove(proposedXml);
                onClose();
              }}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-emerald-600/20 transition active:scale-[0.98]"
            >
              <Check className="w-4 h-4" />
              <span>Approve &amp; Merge to Canvas</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
