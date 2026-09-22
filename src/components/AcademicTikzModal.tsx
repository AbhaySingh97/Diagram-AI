import React, { useState, useMemo } from 'react';
import {
  X,
  Copy,
  Check,
  Download,
  GraduationCap,
  Sparkles,
  Sliders,
  BookOpen
} from 'lucide-react';
import {
  exportDiagramToTikz,
  generateFigureSnippet,
  generateBibtexCitation,
  type TikzExportOptions
} from '../services/academicExporter';

interface AcademicTikzModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentXml: string;
  diagramTitle: string;
  onLockTrigger?: (featureName: string, requiredPlan: 'BASIC' | 'ENGINEER' | 'PREMIUM') => void;
  currentPlan?: string;
}

export const AcademicTikzModal: React.FC<AcademicTikzModalProps> = ({
  isOpen,
  onClose,
  currentXml,
  diagramTitle,
  onLockTrigger,
  currentPlan = 'TRIAL',
}) => {
  const [selectedTheme, setSelectedTheme] = useState<TikzExportOptions['theme']>('ieee');
  const [scale, setScale] = useState<number>(0.85);
  const [includeWrapper, setIncludeWrapper] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'tikz' | 'figure' | 'bibtex'>('tikz');
  const [copied, setCopied] = useState<boolean>(false);

  const cleanFilename = useMemo(() => {
    return `${(diagramTitle || 'architecture').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.tex`;
  }, [diagramTitle]);

  const tikzCode = useMemo(() => {
    if (!currentXml) return '% No diagram loaded';
    return exportDiagramToTikz(currentXml, {
      theme: selectedTheme,
      scale,
      includeDocumentWrapper: includeWrapper
    });
  }, [currentXml, selectedTheme, scale, includeWrapper]);

  const figureSnippet = useMemo(() => {
    return generateFigureSnippet(diagramTitle, cleanFilename);
  }, [diagramTitle, cleanFilename]);

  const bibtexSnippet = useMemo(() => {
    return generateBibtexCitation(diagramTitle);
  }, [diagramTitle]);

  const activeContent = useMemo(() => {
    switch (activeTab) {
      case 'figure':
        return figureSnippet;
      case 'bibtex':
        return bibtexSnippet;
      case 'tikz':
      default:
        return tikzCode;
    }
  }, [activeTab, figureSnippet, bibtexSnippet, tikzCode]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    if (currentPlan === 'TRIAL_EXPIRED') {
      onLockTrigger?.('Academic LaTeX / TikZ Export', 'BASIC');
      return;
    }
    try {
      await navigator.clipboard.writeText(activeContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy code:', err);
    }
  };

  const handleDownload = () => {
    if (currentPlan === 'TRIAL_EXPIRED') {
      onLockTrigger?.('Academic LaTeX / TikZ Export', 'BASIC');
      return;
    }
    try {
      const blob = new Blob([activeContent], { type: 'text/x-tex;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = activeTab === 'bibtex' ? 'references.bib' : cleanFilename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to download file:', err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden text-slate-800 dark:text-slate-100">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-[#27272a] flex items-center justify-between bg-slate-50/50 dark:bg-[#1f1f23]/50">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shadow-xs">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Academic LaTeX / TikZ Studio
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                  Overleaf Ready
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Publication-grade vector code for IEEE Transactions, ACM SIG, Nature & Springer papers
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar Controls */}
        <div className="p-4 border-b border-slate-200 dark:border-[#27272a] bg-slate-100/40 dark:bg-[#141417] flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Theme Presets */}
          <div className="flex items-center space-x-1.5">
            <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 mr-1 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-indigo-500" />
              Theme:
            </span>
            <button
              onClick={() => setSelectedTheme('ieee')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                selectedTheme === 'ieee'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white dark:bg-[#202024] text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-[#2e2e33] hover:bg-slate-50 dark:hover:bg-[#28282e]'
              }`}
            >
              🎓 IEEE (Monochrome)
            </button>
            <button
              onClick={() => setSelectedTheme('acm')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                selectedTheme === 'acm'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white dark:bg-[#202024] text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-[#2e2e33] hover:bg-slate-50 dark:hover:bg-[#28282e]'
              }`}
            >
              📄 ACM (Cool Slate)
            </button>
            <button
              onClick={() => setSelectedTheme('nature')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                selectedTheme === 'nature'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white dark:bg-[#202024] text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-[#2e2e33] hover:bg-slate-50 dark:hover:bg-[#28282e]'
              }`}
            >
              🔬 Nature (Viridis)
            </button>
            <button
              onClick={() => setSelectedTheme('standard')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                selectedTheme === 'standard'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white dark:bg-[#202024] text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-[#2e2e33] hover:bg-slate-50 dark:hover:bg-[#28282e]'
              }`}
            >
              Standard
            </button>
          </div>

          {/* Scale & Options */}
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-1.5">
              <Sliders className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-[11px] text-slate-500 dark:text-zinc-400">Scale:</span>
              <select
                value={scale}
                onChange={(e) => setScale(parseFloat(e.target.value))}
                className="px-2 py-0.5 rounded-md bg-white dark:bg-[#202024] border border-slate-200 dark:border-[#2e2e33] text-xs font-medium focus:outline-hidden"
              >
                <option value={0.7}>0.7x (Compact)</option>
                <option value={0.85}>0.85x (Standard 3.5in)</option>
                <option value={1.0}>1.0x (Original)</option>
                <option value={1.2}>1.2x (Large)</option>
              </select>
            </div>

            <label className="flex items-center space-x-1.5 cursor-pointer text-[11px] text-slate-600 dark:text-zinc-300 select-none">
              <input
                type="checkbox"
                checked={includeWrapper}
                onChange={(e) => setIncludeWrapper(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Full .tex Doc</span>
            </label>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="px-6 pt-3 flex items-center space-x-2 border-b border-slate-200 dark:border-[#27272a] bg-white dark:bg-[#18181b] text-xs font-medium">
          <button
            onClick={() => setActiveTab('tikz')}
            className={`pb-2.5 px-2 border-b-2 transition ${
              activeTab === 'tikz'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
                : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-200'
            }`}
          >
            1. TikZ Diagram Code
          </button>
          <button
            onClick={() => setActiveTab('figure')}
            className={`pb-2.5 px-2 border-b-2 transition ${
              activeTab === 'figure'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
                : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-200'
            }`}
          >
            2. Paper Figure Snippet (\caption)
          </button>
          <button
            onClick={() => setActiveTab('bibtex')}
            className={`pb-2.5 px-2 border-b-2 transition ${
              activeTab === 'bibtex'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
                : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-200'
            }`}
          >
            3. BibTeX Citation
          </button>
        </div>

        {/* Code Content Body */}
        <div className="flex-1 overflow-auto p-4 bg-slate-950 font-mono text-xs text-slate-200 leading-relaxed select-text min-h-[320px]">
          <pre className="whitespace-pre overflow-x-auto">
            <code>{activeContent}</code>
          </pre>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-[#27272a] bg-slate-50/70 dark:bg-[#1c1c20] flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2 text-slate-500 dark:text-zinc-400">
            <BookOpen className="w-4 h-4 text-indigo-500 shrink-0" />
            <span className="hidden sm:inline">
              Compile with <code className="text-slate-700 dark:text-zinc-300 font-mono">pdflatex</code> or paste directly into Overleaf.
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleCopy}
              className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition shadow-xs ${
                copied
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white dark:bg-[#28282e] hover:bg-slate-100 dark:hover:bg-[#32323a] text-slate-700 dark:text-white border border-slate-200 dark:border-[#383842]'
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied to Clipboard!' : 'Copy Code'}</span>
            </button>

            <button
              onClick={handleDownload}
              className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white transition shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download File</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
