import React, { useState } from 'react';
import {
  X,
  Play,
  Sparkles,
  Layers,
  ArrowRight,
  Check,
  Copy,
  AlertCircle,
  FileCode2
} from 'lucide-react';
import {
  convertUniversalTextToDrawioXml,
  detectDiagramTextFormat,
  type DiagramTextFormat
} from '../services/mermaidConverter';

interface MermaidImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportDiagram: (xml: string, title?: string) => void;
}

interface TemplatePreset {
  name: string;
  format: 'mermaid' | 'plantuml' | 'graphviz';
  code: string;
}

const SAMPLE_TEMPLATES: TemplatePreset[] = [
  {
    name: 'Microservices (Mermaid)',
    format: 'mermaid',
    code: `graph TD
    subgraph Edge ["Client & CDN Layer"]
        CDN[Cloudflare CDN] --> WAF[Web App Firewall]
        WAF --> LB[Application Load Balancer]
    end

    subgraph Microservices ["Kubernetes Cluster"]
        LB --> AuthSvc[Auth Service]
        LB --> OrderSvc[Order Service]
        LB --> PaySvc[Payment Gateway]
    end

    subgraph Storage ["Persistent Data Layer"]
        AuthSvc --> Redis[(Redis Cache)]
        OrderSvc --> Postgres[(PostgreSQL DB)]
        PaySvc --> StripeAPI[Stripe / Bank API]
    end`
  },
  {
    name: 'Cloud Subsystems (PlantUML)',
    format: 'plantuml',
    code: `@startuml
left to right direction

package "Ingress Layer" {
  [API Gateway] as gw
  [Rate Limiter] as limiter
}

package "Core Backend" {
  [User Service] as users
  [Billing Service] as billing
  database "User Database" as userDb
  database "Billing Database" as billDb
}

package "Message Broker" {
  queue "Event Queue" as kafka
}

gw --> limiter
limiter --> users
limiter --> billing
users --> userDb
billing --> billDb
users ..> kafka : emit user.created
billing ..> kafka : emit invoice.paid
@enduml`
  },
  {
    name: 'CI/CD Build Pipeline (Graphviz DOT)',
    format: 'graphviz',
    code: `digraph G {
  rankdir=LR;

  subgraph cluster_source {
    label = "Source Control";
    "Git Push" [shape=box];
    "Webhook Trigger" [shape=box];
  }

  subgraph cluster_ci {
    label = "Continuous Integration";
    "Linter & Typecheck" [shape=box];
    "Unit Test Suite" [shape=box];
    "Docker Image Build" [shape=box];
  }

  subgraph cluster_deploy {
    label = "Staging & Production";
    "Canary Rollout" [shape=box];
    "Production Kubernetes" [shape=box];
  }

  "Git Push" -> "Webhook Trigger";
  "Webhook Trigger" -> "Linter & Typecheck";
  "Linter & Typecheck" -> "Unit Test Suite";
  "Unit Test Suite" -> "Docker Image Build";
  "Docker Image Build" -> "Canary Rollout" [label="image pushed", style=dashed];
  "Canary Rollout" -> "Production Kubernetes" [label="metrics verified"];
}`
  },
  {
    name: 'ML Pipeline (Mermaid)',
    format: 'mermaid',
    code: `graph LR
    RawData[Raw S3 Bucket] --> Spark[Apache Spark Cluster]
    Spark --> FeatureStore[(Feature Store)]
    FeatureStore --> Train[PyTorch Distributed Trainer]
    Train --> ModelReg[(MLflow Registry)]
    ModelReg --> Triton[Triton Inference Server]
    Triton --> Monitoring[Prometheus & Grafana]`
  }
];

export const MermaidImportModal: React.FC<MermaidImportModalProps> = ({
  isOpen,
  onClose,
  onImportDiagram
}) => {
  const [selectedFormat, setSelectedFormat] = useState<DiagramTextFormat>('auto');
  const [inputText, setInputText] = useState<string>(SAMPLE_TEMPLATES[0].code);
  const [diagramTitle, setDiagramTitle] = useState<string>('Universal Precision Architecture');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  if (!isOpen) return null;

  const detected = detectDiagramTextFormat(inputText);

  const handleConvert = async () => {
    setError(null);
    setLoading(true);
    try {
      const result = await convertUniversalTextToDrawioXml(inputText, selectedFormat);
      if (result.success && result.xml) {
        onImportDiagram(result.xml, diagramTitle);
        onClose();
      } else {
        setError(result.error || 'Failed to parse and lay out diagram.');
      }
    } catch (err: any) {
      setError(err?.message || 'Error converting diagram code.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(inputText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-tr from-cyan-500/20 to-indigo-500/20 border border-cyan-500/30 rounded-xl text-cyan-400">
              <FileCode2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white tracking-wide">Universal Text & Code Ingestor</h2>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded-full">
                  ELK Precision
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Compile Mermaid, PlantUML, or Graphviz DOT into collision-free Draw.io and TikZ diagrams.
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

        {/* Format & Preset Switchers */}
        <div className="flex items-center justify-between px-6 py-2.5 bg-slate-950/40 border-b border-slate-800/80 gap-3 overflow-x-auto">
          {/* Format selector */}
          <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800 shrink-0">
            {(['auto', 'mermaid', 'plantuml', 'graphviz'] as const).map((fmt) => (
              <button
                key={fmt}
                onClick={() => setSelectedFormat(fmt)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                  selectedFormat === fmt
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {fmt === 'auto' ? `Auto (${detected.toUpperCase()})` : fmt}
              </button>
            ))}
          </div>

          {/* Presets */}
          <div className="flex items-center gap-1.5 overflow-x-auto shrink-0">
            <span className="text-xs font-semibold text-slate-400 flex items-center gap-1 shrink-0 mr-1">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> Presets:
            </span>
            {SAMPLE_TEMPLATES.map((tmpl) => (
              <button
                key={tmpl.name}
                onClick={() => {
                  setInputText(tmpl.code);
                  setSelectedFormat(tmpl.format);
                  setDiagramTitle(tmpl.name);
                  setError(null);
                }}
                className="px-2.5 py-1 text-xs font-medium bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 border border-slate-700 rounded-lg transition-colors whitespace-nowrap"
              >
                {tmpl.name}
              </button>
            ))}
          </div>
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
                <Layers className="w-3.5 h-3.5 text-cyan-400" /> Text Definition (Mermaid / PlantUML / Graphviz DOT)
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
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                setError(null);
              }}
              rows={13}
              className="w-full flex-1 p-4 bg-slate-950 border border-slate-800 rounded-xl font-mono text-xs text-cyan-300 leading-relaxed focus:outline-none focus:border-cyan-500 resize-none transition-colors"
              placeholder="Paste graph TD, @startuml, or digraph G { ... } code here..."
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
              disabled={loading || !inputText.trim()}
              className="flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-lg shadow-cyan-900/30 transition-all"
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
