import React, { useState } from 'react';
import {
  X,
  Code2,
  Play,
  Sparkles,
  Layers,
  ArrowRight,
  Check,
  Copy,
  AlertCircle
} from 'lucide-react';
import { convertMermaidToDrawioXml } from '../services/mermaidConverter';

interface MermaidImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportDiagram: (xml: string, title?: string) => void;
}

const SAMPLE_MERMAID_TEMPLATES = [
  {
    name: 'Microservices Architecture',
    code: `graph TD
    subgraph Frontend ["Client & Edge Layer"]
        CDN[Cloudflare CDN] --> WAF[Web App Firewall]
        WAF --> LB[Application Load Balancer]
    end

    subgraph Microservices ["Kubernetes Cluster"]
        LB --> AuthSvc[Auth Service]
        LB --> OrderSvc[Order Service]
        LB --> PaySvc[Payment Gateway]
    end

    subgraph Storage ["Persistent Storage"]
        AuthSvc --> Redis[(Redis Cache)]
        OrderSvc --> Postgres[(PostgreSQL DB)]
        PaySvc --> StripeAPI[Stripe / Bank API]
    end`
  },
  {
    name: 'ML Data Pipeline',
    code: `graph LR
    RawData[Raw S3 Bucket] --> Spark[Apache Spark Cluster]
    Spark --> FeatureStore[(Feature Store)]
    FeatureStore --> Train[PyTorch Distributed Trainer]
    Train --> ModelReg[(MLflow Registry)]
    ModelReg --> Triton[Triton Inference Server]
    Triton --> Monitoring[Prometheus & Grafana]`
  },
  {
    name: 'Decision & Approval Flow',
    code: `flowchart TD
    Start([User Submits Request]) --> CheckAuth{Is Authenticated?}
    CheckAuth -- No --> Redirect[Redirect to Login]
    CheckAuth -- Yes --> RoleCheck{User Role?}
    RoleCheck -- Admin --> AutoApprove[Auto-Approve & Dispatch]
    RoleCheck -- Member --> ManagerReview[Pending Manager Review]
    ManagerReview --> Decision{Approved?}
    Decision -- Yes --> Dispatch[Execute Pipeline]
    Decision -- No --> RejectNotify[Send Rejection Email]
    AutoApprove --> Dispatch
    Dispatch --> Finish([Complete])`
  }
];

export const MermaidImportModal: React.FC<MermaidImportModalProps> = ({
  isOpen,
  onClose,
  onImportDiagram
}) => {
  const [mermaidText, setMermaidText] = useState<string>(SAMPLE_MERMAID_TEMPLATES[0].code);
  const [diagramTitle, setDiagramTitle] = useState<string>('Mermaid Precision Architecture');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleConvert = async () => {
    setError(null);
    setLoading(true);
    try {
      const result = await convertMermaidToDrawioXml(mermaidText);
      if (result.success && result.xml) {
        onImportDiagram(result.xml, diagramTitle);
        onClose();
      } else {
        setError(result.error || 'Failed to parse Mermaid diagram.');
      }
    } catch (err: any) {
      setError(err?.message || 'Error converting Mermaid code.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(mermaidText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-tr from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 rounded-xl text-cyan-400">
              <Code2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white tracking-wide">Mermaid & Text Ingestion Studio</h2>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded-full">
                  ELK Precision
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Compile text flowcharts into mathematically-routed Draw.io and TikZ diagrams with collision avoidance.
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

        {/* Preset Selector */}
        <div className="flex items-center gap-2 px-6 py-2.5 bg-slate-950/30 border-b border-slate-800/60 overflow-x-auto">
          <span className="text-xs font-semibold text-slate-400 flex items-center gap-1 shrink-0 mr-1">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> Presets:
          </span>
          {SAMPLE_MERMAID_TEMPLATES.map((tmpl) => (
            <button
              key={tmpl.name}
              onClick={() => {
                setMermaidText(tmpl.code);
                setDiagramTitle(tmpl.name);
                setError(null);
              }}
              className="px-3 py-1 text-xs font-medium bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 border border-slate-700 rounded-lg transition-colors whitespace-nowrap"
            >
              {tmpl.name}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 p-6 flex flex-col gap-4 overflow-y-auto">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Diagram Title
            </label>
            <input
              type="text"
              value={diagramTitle}
              onChange={(e) => setDiagramTitle(e.target.value)}
              className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-cyan-500 transition-colors"
              placeholder="e.g., Cloud Architecture Pipeline"
            />
          </div>

          <div className="flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-cyan-400" /> Mermaid / Text Definition
              </label>
              <button
                onClick={handleCopy}
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-cyan-400 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy Code'}
              </button>
            </div>
            <textarea
              value={mermaidText}
              onChange={(e) => {
                setMermaidText(e.target.value);
                setError(null);
              }}
              rows={14}
              className="w-full flex-1 p-4 bg-slate-950 border border-slate-800 rounded-xl font-mono text-xs text-cyan-300 leading-relaxed focus:outline-none focus:border-cyan-500 resize-none transition-colors"
              placeholder="Paste graph TD or flowchart LR code here..."
            />
          </div>

          {error && (
            <div className="flex items-start gap-2.5 p-3.5 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-800 bg-slate-950/60">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <span>Powered by</span>
            <span className="font-semibold text-slate-200">Eclipse Layout Kernel (ELK)</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleConvert}
              disabled={loading || !mermaidText.trim()}
              className="flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-lg shadow-cyan-900/30 transition-all"
            >
              {loading ? (
                <>Computing Geometry...</>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Compile & Render into Canvas
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
