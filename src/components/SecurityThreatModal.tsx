import React, { useState, useMemo } from 'react';
import {
  X,
  Shield,
  ShieldAlert,
  Download,
  Copy,
  Check,
  Lock,
  CheckCircle2,
  Layers,
  Loader2,
  Wand2
} from 'lucide-react';
import { runSecurityThreatAudit, autoRemediateDiagram, type SecurityAuditResult } from '../services/threatModelingEngine';

interface SecurityThreatModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentXml: string;
  diagramTitle: string;
  onApplyFix?: (patchedXml: string) => void;
}

export const SecurityThreatModal: React.FC<SecurityThreatModalProps> = ({
  isOpen,
  onClose,
  currentXml,
  diagramTitle,
  onApplyFix
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [copied, setCopied] = useState<boolean>(false);
  const [isRemediating, setIsRemediating] = useState<boolean>(false);
  const [remediationSummary, setRemediationSummary] = useState<string[] | null>(null);

  const audit: SecurityAuditResult = useMemo(() => {
    return runSecurityThreatAudit(currentXml, diagramTitle);
  }, [currentXml, diagramTitle]);

  if (!isOpen) return null;

  const filteredThreats = selectedCategory === 'ALL'
    ? audit.threats
    : audit.threats.filter((t) => t.category === selectedCategory);

  const handleCopyReport = () => {
    navigator.clipboard.writeText(audit.auditMarkdownReport);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadReport = () => {
    const blob = new Blob([audit.auditMarkdownReport], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stride-security-report-${(diagramTitle || 'architecture').toLowerCase().replace(/\s+/g, '-')}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleAutoRemediate = async () => {
    setIsRemediating(true);
    try {
      const res = await autoRemediateDiagram(currentXml, diagramTitle);
      setRemediationSummary(res.fixes);
      if (onApplyFix) {
        onApplyFix(res.remediatedXml);
      }
    } catch (err) {
      console.error('Auto remediation failed:', err);
    } finally {
      setIsRemediating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl h-[90vh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/80 select-none">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-tr from-emerald-500/20 to-cyan-500/20 border border-emerald-500/30 rounded-xl text-emerald-400">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white tracking-wide">Automated STRIDE Threat Modeling & Compliance Auditor</h2>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-full">
                  SOC2 / HIPAA / PCI
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {diagramTitle} • Trust boundary mapping, STRIDE vulnerability discovery, and compliance gap analysis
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

        {/* Top Scorecards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-6 pb-3 bg-slate-950/40">
          <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl">
            <div className="text-xs text-slate-400 flex items-center gap-1.5 mb-1">
              <Shield className="w-3.5 h-3.5 text-emerald-400" /> Overall Security
            </div>
            <div className="text-2xl font-black text-white flex items-baseline gap-1">
              <span className={audit.overallSecurityScore >= 70 ? 'text-emerald-400' : 'text-amber-400'}>
                {audit.overallSecurityScore}
              </span>
              <span className="text-xs font-normal text-slate-500">/ 100</span>
            </div>
          </div>

          <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl">
            <div className="text-xs text-slate-400 flex items-center gap-1.5 mb-1">
              <Lock className="w-3.5 h-3.5 text-blue-400" /> SOC 2 Type II
            </div>
            <div className="text-2xl font-black text-blue-400">
              {audit.soc2Score}% <span className="text-xs font-normal text-slate-400">readiness</span>
            </div>
          </div>

          <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl">
            <div className="text-xs text-slate-400 flex items-center gap-1.5 mb-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-purple-400" /> HIPAA Security
            </div>
            <div className="text-2xl font-black text-purple-400">
              {audit.hipaaScore}% <span className="text-xs font-normal text-slate-400">compliance</span>
            </div>
          </div>

          <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl">
            <div className="text-xs text-slate-400 flex items-center gap-1.5 mb-1">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" /> Critical Threats
            </div>
            <div className="text-2xl font-black text-rose-400">
              {audit.criticalThreatCount} <span className="text-xs font-normal text-slate-400">detected</span>
            </div>
          </div>
        </div>

        {/* Trust Boundary Summary */}
        <div className="px-6 py-2.5 bg-slate-950/30 border-b border-slate-800 flex items-center gap-2 overflow-x-auto">
          <span className="text-xs font-semibold text-slate-400 flex items-center gap-1 mr-1 shrink-0">
            <Layers className="w-3.5 h-3.5 text-emerald-400" /> Trust Zones:
          </span>
          {audit.trustBoundariesDetected.map((tz) => (
            <div
              key={tz.name}
              className="px-2.5 py-1 text-[11px] font-medium bg-slate-900 border border-slate-800 rounded-lg text-slate-300 flex items-center gap-1.5 whitespace-nowrap"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>{tz.name}</span>
              <span className="font-mono text-slate-500">({tz.nodeCount})</span>
            </div>
          ))}
        </div>

        {/* Action & Filter Bar */}
        <div className="flex items-center justify-between px-6 py-2.5 bg-slate-950/60 border-b border-slate-800 gap-3 overflow-x-auto">
          {/* Category Filter */}
          <div className="flex items-center gap-1 overflow-x-auto shrink-0">
            {(['ALL', 'Spoofing', 'Tampering', 'Repudiation', 'Information Disclosure', 'Denial of Service', 'Elevation of Privilege'] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition ${
                  selectedCategory === cat
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onApplyFix && (
              <button
                onClick={handleAutoRemediate}
                disabled={isRemediating || audit.threats.length === 0}
                className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 disabled:opacity-50 rounded-xl shadow-lg shadow-emerald-950/60 transition active:scale-95"
              >
                {isRemediating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                ) : (
                  <Wand2 className="w-3.5 h-3.5 text-white" />
                )}
                <span>1-Click Auto-Remediate</span>
              </button>
            )}
            <button
              onClick={handleCopyReport}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Report'}</span>
            </button>
            <button
              onClick={handleDownloadReport}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Audit (.md)</span>
            </button>
          </div>
        </div>

        {/* Remediation Applied Notice */}
        {remediationSummary && (
          <div className="px-6 py-3 bg-emerald-950/40 border-b border-emerald-500/30 flex items-start gap-3 animate-in slide-in-from-top-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <span className="font-bold text-emerald-300">Successfully Applied {remediationSummary.length} Security Patches to Diagram:</span>
              <ul className="list-disc list-inside mt-1 text-slate-300 space-y-0.5">
                {remediationSummary.map((fix, idx) => (
                  <li key={idx}>{fix}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Threat List Body */}
        <div className="flex-1 p-6 overflow-y-auto space-y-3 bg-slate-950/20">
          {filteredThreats.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-slate-800 rounded-2xl bg-slate-900/30">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
              <div className="font-bold text-sm text-white">No active threats detected in this category</div>
              <p className="text-xs text-slate-400 mt-1">Trust boundaries and encryption protocols comply with baseline standards.</p>
            </div>
          ) : (
            filteredThreats.map((threat) => (
              <div
                key={threat.id}
                className={`p-4 rounded-xl border transition ${
                  threat.severity === 'CRITICAL'
                    ? 'bg-rose-950/20 border-rose-500/40'
                    : threat.severity === 'HIGH'
                    ? 'bg-amber-950/20 border-amber-500/40'
                    : 'bg-slate-900 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                        threat.severity === 'CRITICAL'
                          ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                          : threat.severity === 'HIGH'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {threat.severity}
                    </span>
                    <span className="text-xs font-semibold text-emerald-400">
                      STRIDE: {threat.category}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    {threat.complianceImpact.join(' • ')}
                  </div>
                </div>

                <div className="font-bold text-sm text-white mb-1.5">{threat.title}</div>
                <p className="text-xs text-slate-300 mb-2.5 leading-relaxed">{threat.description}</p>

                <div className="p-3 bg-slate-950/60 border border-slate-800/80 rounded-lg text-xs text-slate-200">
                  <span className="font-semibold text-emerald-400">🛡️ Recommended Patch: </span>
                  {threat.remediation}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-slate-800 bg-slate-950/80 text-xs text-slate-400 select-none">
          <div>
            <span>Security Framework: </span>
            <span className="text-slate-200 font-semibold">Microsoft STRIDE Model + NIST SP 800-207 Zero Trust</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-lg transition"
          >
            Close Audit
          </button>
        </div>
      </div>
    </div>
  );
};
