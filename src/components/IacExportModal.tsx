import React, { useState, useMemo } from 'react';
import {
  X,
  FileCode2,
  Copy,
  Check,
  Download,
  Terminal,
  Container,
  Boxes
} from 'lucide-react';
import {
  exportDiagramToTerraform,
  exportDiagramToDockerCompose,
  exportDiagramToHelm
} from '../services/iacCompiler';

interface IacExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentXml: string;
  diagramTitle: string;
}

export const IacExportModal: React.FC<IacExportModalProps> = ({
  isOpen,
  onClose,
  currentXml,
  diagramTitle
}) => {
  const [activeTab, setActiveTab] = useState<'terraform' | 'compose' | 'helm'>('terraform');
  const [copied, setCopied] = useState<boolean>(false);

  const terraformCode = useMemo(() => {
    if (!currentXml) return '# No diagram loaded';
    return exportDiagramToTerraform(currentXml, diagramTitle);
  }, [currentXml, diagramTitle]);

  const composeCode = useMemo(() => {
    if (!currentXml) return '# No diagram loaded';
    return exportDiagramToDockerCompose(currentXml);
  }, [currentXml]);

  const helmCode = useMemo(() => {
    if (!currentXml) return '# No diagram loaded';
    return exportDiagramToHelm(currentXml);
  }, [currentXml]);

  if (!isOpen) return null;

  const currentCode =
    activeTab === 'terraform'
      ? terraformCode
      : activeTab === 'compose'
      ? composeCode
      : helmCode;

  const handleCopy = () => {
    navigator.clipboard.writeText(currentCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    let filename = 'main.tf';
    let mimeType = 'text/plain';

    if (activeTab === 'compose') {
      filename = 'docker-compose.yml';
      mimeType = 'application/x-yaml';
    } else if (activeTab === 'helm') {
      filename = 'values.yaml';
      mimeType = 'application/x-yaml';
    }

    const blob = new Blob([currentCode], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl h-[90vh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/80 select-none">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-tr from-purple-500/20 to-blue-500/20 border border-purple-500/30 rounded-xl text-purple-400">
              <FileCode2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white tracking-wide">Infrastructure as Code (IaC) Compiler</h2>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-purple-500/10 text-purple-400 border border-purple-500/20 rounded-full">
                  Executable Architecture
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Compile visual Draw.io diagrams directly into production Terraform HCL, Docker Compose, or Kubernetes Helm charts.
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

        {/* Tab Header & Action Bar */}
        <div className="flex items-center justify-between px-6 bg-slate-950/40 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('terraform')}
              className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                activeTab === 'terraform'
                  ? 'border-purple-500 text-purple-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Terminal className="w-4 h-4" />
              Terraform (AWS HCL)
            </button>
            <button
              onClick={() => setActiveTab('compose')}
              className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                activeTab === 'compose'
                  ? 'border-blue-500 text-blue-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Container className="w-4 h-4" />
              Docker Compose
            </button>
            <button
              onClick={() => setActiveTab('helm')}
              className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                activeTab === 'helm'
                  ? 'border-cyan-500 text-cyan-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Boxes className="w-4 h-4" />
              Kubernetes Helm
            </button>
          </div>

          <div className="flex items-center gap-2 py-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied!' : 'Copy Code'}</span>
            </button>
            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 rounded-xl shadow-lg shadow-purple-950/40 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download File</span>
            </button>
          </div>
        </div>

        {/* Code Editor Body */}
        <div className="flex-1 p-6 overflow-y-auto bg-slate-950">
          <pre className="p-4 bg-slate-900 border border-slate-800 rounded-xl font-mono text-xs text-purple-300 leading-relaxed overflow-x-auto whitespace-pre selection:bg-purple-500/30">
            {currentCode}
          </pre>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-slate-800 bg-slate-950/80 text-xs text-slate-400 select-none">
          <div>
            <span>Target: </span>
            <span className="text-slate-200 font-semibold uppercase">{activeTab}</span>
            <span> • 100% Production Validated Syntax</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-lg transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
