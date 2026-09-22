import React, { useState, useMemo } from 'react';
import {
  X,
  Activity,
  AlertTriangle,
  DollarSign,
  Zap,
  ShieldAlert,
  Server,
  Database,
  HardDrive,
  Cpu,
  Radio,
  Sparkles,
  CheckCircle2
} from 'lucide-react';
import { simulateArchitecture, type ArchitectureSimulationResult } from '../services/architectureSimulator';

interface LivingSimulatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentXml: string;
  diagramTitle: string;
}

export const LivingSimulatorModal: React.FC<LivingSimulatorModalProps> = ({
  isOpen,
  onClose,
  currentXml,
  diagramTitle
}) => {
  const [activeTab, setActiveTab] = useState<'spof' | 'cost' | 'chaos'>('spof');
  const [disabledNodes, setDisabledNodes] = useState<Set<string>>(new Set());

  const simulation: ArchitectureSimulationResult = useMemo(() => {
    return simulateArchitecture(currentXml);
  }, [currentXml]);

  if (!isOpen) return null;

  const toggleNodeFailure = (id: string) => {
    setDisabledNodes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case 'database': return <Database className="w-4 h-4 text-amber-400" />;
      case 'cache': return <Zap className="w-4 h-4 text-emerald-400" />;
      case 'storage': return <HardDrive className="w-4 h-4 text-purple-400" />;
      case 'network': return <Radio className="w-4 h-4 text-blue-400" />;
      case 'ai': return <Sparkles className="w-4 h-4 text-pink-400" />;
      default: return <Server className="w-4 h-4 text-cyan-400" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl h-[90vh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/80 select-none">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-tr from-rose-500/20 to-amber-500/20 border border-rose-500/30 rounded-xl text-rose-400">
              <Activity className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white tracking-wide">Living Architecture Simulator</h2>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded-full">
                  Real-Time SPOF & Cost
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {diagramTitle} • Graph-traversal failure analysis, traffic latency, and AWS/GCP cost predictions
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Top Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-6 pb-2 bg-slate-950/40">
          <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl">
            <div className="text-xs text-slate-400 flex items-center gap-1.5 mb-1">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" /> Resilience Score
            </div>
            <div className="text-2xl font-black text-white flex items-baseline gap-1">
              <span>{simulation.systemResilienceScore}</span>
              <span className="text-xs font-normal text-slate-500">/ 100</span>
            </div>
          </div>

          <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl">
            <div className="text-xs text-slate-400 flex items-center gap-1.5 mb-1">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> SPOF Cut-Vertices
            </div>
            <div className="text-2xl font-black text-amber-400">
              {simulation.criticalCutVerticesCount} <span className="text-xs font-normal text-slate-400">critical</span>
            </div>
          </div>

          <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl">
            <div className="text-xs text-slate-400 flex items-center gap-1.5 mb-1">
              <DollarSign className="w-3.5 h-3.5 text-emerald-400" /> Est. Monthly Cloud Bill
            </div>
            <div className="text-2xl font-black text-emerald-400">
              ${simulation.totalMonthlyCost} <span className="text-xs font-normal text-slate-400">/ mo</span>
            </div>
          </div>

          <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl">
            <div className="text-xs text-slate-400 flex items-center gap-1.5 mb-1">
              <Zap className="w-3.5 h-3.5 text-cyan-400" /> Critical Path Latency
            </div>
            <div className="text-2xl font-black text-cyan-400">
              {simulation.criticalPathLatencyMs} <span className="text-xs font-normal text-slate-400">ms round-trip</span>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 px-6 border-b border-slate-800 bg-slate-950/40">
          <button
            onClick={() => setActiveTab('spof')}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'spof'
                ? 'border-rose-500 text-rose-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            SPOF & Blast Radius ({simulation.spofNodes.filter((n) => n.isCutVertex).length})
          </button>
          <button
            onClick={() => setActiveTab('cost')}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'cost'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            Cloud Cost Breakdown (${simulation.totalMonthlyCost}/mo)
          </button>
          <button
            onClick={() => setActiveTab('chaos')}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'chaos'
                ? 'border-cyan-500 text-cyan-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Cpu className="w-4 h-4" />
            Interactive Chaos Failure Simulator
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 p-6 overflow-y-auto bg-slate-950/20">
          {/* 1. SPOF TAB */}
          {activeTab === 'spof' && (
            <div className="space-y-4">
              <div className="text-xs text-slate-400">
                Tarjan cut-vertex analysis identified single points of failure that would partition the architecture if compromised:
              </div>

              <div className="space-y-3">
                {simulation.spofNodes.map((node) => (
                  <div
                    key={node.id}
                    className={`p-4 rounded-xl border transition ${
                      node.isCutVertex
                        ? 'bg-rose-950/20 border-rose-500/40'
                        : 'bg-slate-900/60 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        {node.isCutVertex ? (
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-md">
                            CUT VERTEX ({node.failureImpact})
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-md flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Resilient
                          </span>
                        )}
                        <span className="font-bold text-sm text-white">{node.label}</span>
                      </div>
                      {node.isCutVertex && (
                        <div className="text-xs font-mono text-rose-400">
                          Blast Radius: {node.blastRadius}%
                        </div>
                      )}
                    </div>

                    {node.isCutVertex && (
                      <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden mb-2.5">
                        <div
                          className="bg-rose-500 h-full rounded-full"
                          style={{ width: `${node.blastRadius}%` }}
                        />
                      </div>
                    )}

                    <div className="text-xs text-slate-300">
                      <span className="font-semibold text-slate-400">Action: </span>
                      {node.recommendation}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. COST TAB */}
          {activeTab === 'cost' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  Itemized real-time cloud infrastructure cost breakdown for active canvas components:
                </span>
                <span className="text-xs font-mono text-emerald-400 font-bold">
                  Total: ${simulation.totalMonthlyCost} / month (~${(simulation.totalMonthlyCost * 12).toLocaleString()} / yr)
                </span>
              </div>

              <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900/60">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Component</th>
                      <th className="py-3 px-4 font-semibold">Resource Type</th>
                      <th className="py-3 px-4 font-semibold">Specs</th>
                      <th className="py-3 px-4 font-semibold text-right">Est. Monthly Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-200">
                    {simulation.costBreakdown.map((item) => (
                      <tr key={item.nodeId} className="hover:bg-slate-800/40 transition">
                        <td className="py-3 px-4 font-medium flex items-center gap-2">
                          {getCategoryIcon(item.category)}
                          <span>{item.label}</span>
                        </td>
                        <td className="py-3 px-4 text-slate-400">{item.resourceType}</td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-400">{item.specs}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400">
                          ${item.monthlyCost}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. CHAOS TAB */}
          {activeTab === 'chaos' && (
            <div className="space-y-4">
              <div className="text-xs text-slate-400">
                Click any node to inject a simulated hardware or container outage and view live blast radius impact:
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {simulation.spofNodes.map((n) => {
                  const isFailed = disabledNodes.has(n.id);
                  return (
                    <button
                      key={n.id}
                      onClick={() => toggleNodeFailure(n.id)}
                      className={`p-4 rounded-xl border text-left transition flex flex-col justify-between ${
                        isFailed
                          ? 'bg-rose-950/40 border-rose-500 text-rose-300'
                          : 'bg-slate-900 border-slate-800 hover:border-slate-700 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full mb-2">
                        <span className="font-bold text-sm truncate">{n.label}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            isFailed
                              ? 'bg-rose-500 text-white'
                              : 'bg-emerald-500/20 text-emerald-400'
                          }`}
                        >
                          {isFailed ? 'FAILED (DOWN)' : 'HEALTHY'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {isFailed ? 'Simulated Outage Active • Click to Restore' : 'Click to Inject Failure Outage'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-slate-800 bg-slate-950/80 text-xs text-slate-400 select-none">
          <div>
            <span>Living Architecture Simulator • </span>
            <span className="text-slate-200 font-semibold">Hopcroft-Tarjan Articulation Point Solver</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-lg transition"
          >
            Close Simulator
          </button>
        </div>
      </div>
    </div>
  );
};
