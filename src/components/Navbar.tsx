import React, { useState, useEffect, useRef } from 'react';
import {
  Settings,
  Download,
  ExternalLink,
  Code2,
  FileDown,
  History,
  Search,
  Upload,
  Image,
  Pencil,
  Check,
  X,
  ChevronDown,
  FileText,
  Copy,
  GraduationCap,
  Zap,
  LayoutGrid,
  Layers,
  Activity,
  ShieldAlert,
  Terminal,
  Camera,
  Maximize2,
  GitCompare,
  Users
} from 'lucide-react';
import type { LLMConfig, AppUpdateInfo, PlanType } from '../types';
import type { User } from 'firebase/auth';
import { downloadDrawioFile, downloadXmlFile, generateDrawioUrl } from '../services/xmlParser';
import { exportDiagramToTikz } from '../services/academicExporter';
import { exportDiagramToSvg, downloadSvgFile } from '../services/vectorExporter';
import { checkForAppUpdate, CURRENT_APP_VERSION } from '../services/updateService';
import { UserProfileDropdown } from './UserProfileDropdown';
import { BrandLogo } from './BrandLogo';

interface NavbarProps {
  currentXml: string;
  diagramTitle: string;
  config: LLMConfig;
  historyCount?: number;
  user?: User | null;
  isSyncing?: boolean;
  cloudDiagramCount?: number;
  currentDiagramId?: string | null;
  currentPlan?: string;
  canvasMode?: 'precision' | 'drawio';
  onToggleCanvasMode?: (mode: 'precision' | 'drawio') => void;
  onOpenSettings: () => void;
  onOpenXmlEditor: () => void;
  onOpenTemplates?: () => void;
  onOpenHistory?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenCloudDiagrams?: () => void;
  onOpenPricing?: () => void;
  onOpenSupport?: () => void;
  onOpenAuth?: (mode?: 'signin' | 'signup') => void;
  onOpenAccount?: (tab?: 'profile' | 'subscription' | 'invoices') => void;
  onOpenAcademicTikz?: () => void;
  onOpenMermaidImport?: () => void;
  onOpenSimulator?: () => void;
  onOpenIacExport?: () => void;
  onOpenThreatModeling?: () => void;
  onOpenVectorStudio?: () => void;
  onOpenWhiteboardRectifier?: () => void;
  onOpenDiff?: () => void;
  collaborators?: Array<{ id: string; name: string; color: string; avatar?: string }>;
  onApplyPrecisionLayout?: (algorithm: 'layered' | 'orthogonal' | 'mrtree' | 'academic') => void;
  onApplyPalette?: (palette: any) => void;
  onImportFile?: (file: File) => void;
  onRenameTitle?: (newTitle: string) => void;
  onLockTrigger?: (featureName: string, requiredPlan: 'BASIC' | 'ENGINEER' | 'PREMIUM') => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentXml,
  diagramTitle,
  config,
  historyCount = 0,
  user = null,
  isSyncing = false,
  cloudDiagramCount = 0,
  currentPlan = 'TRIAL',
  canvasMode = 'precision',
  onToggleCanvasMode,
  onOpenSettings,
  onOpenXmlEditor,
  onOpenHistory,
  onOpenCommandPalette,
  onOpenCloudDiagrams,
  onOpenPricing,
  onOpenSupport,
  onOpenAuth,
  onOpenAccount,
  onOpenAcademicTikz,
  onOpenMermaidImport,
  onOpenSimulator,
  onOpenIacExport,
  onOpenThreatModeling,
  onOpenVectorStudio,
  onOpenWhiteboardRectifier,
  onOpenDiff,
  collaborators = [],
  onApplyPrecisionLayout,
  onImportFile,
  onRenameTitle,
  onLockTrigger,
}) => {
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(diagramTitle);
  const [pngExporting, setPngExporting] = useState(false);
  const [copiedLatex, setCopiedLatex] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isLayoutOpen, setIsLayoutOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const exportDropdownRef = useRef<HTMLDivElement>(null);
  const layoutDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    checkForAppUpdate(CURRENT_APP_VERSION).then((info) => {
      if (info.hasUpdate) setUpdateInfo(info);
    });
  }, []);

  // Sync titleDraft when diagramTitle prop changes from outside
  useEffect(() => {
    if (!isEditingTitle) setTitleDraft(diagramTitle);
  }, [diagramTitle, isEditingTitle]);

  // Focus input when editing starts
  useEffect(() => {
    if (isEditingTitle) {
      setTimeout(() => titleInputRef.current?.select(), 50);
    }
  }, [isEditingTitle]);

  // Close dropdowns on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (exportDropdownRef.current && !exportDropdownRef.current.contains(e.target as Node)) {
        setIsExportOpen(false);
      }
      if (layoutDropdownRef.current && !layoutDropdownRef.current.contains(e.target as Node)) {
        setIsLayoutOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isExportAllowed = currentPlan !== 'TRIAL';
  const isDrawioAllowed = currentPlan !== 'TRIAL';
  const isImportAllowed = currentPlan !== 'TRIAL';

  const handleDownloadDrawio = () => {
    setIsExportOpen(false);
    if (!isExportAllowed) {
      onLockTrigger?.('Export .drawio Diagrams', 'BASIC');
      return;
    }
    downloadDrawioFile(currentXml, `${diagramTitle.toLowerCase().replace(/\s+/g, '-') || 'diagram'}.drawio`);
  };

  const handleDownloadXml = () => {
    setIsExportOpen(false);
    if (!isExportAllowed) {
      onLockTrigger?.('Export XML Diagrams', 'BASIC');
      return;
    }
    downloadXmlFile(currentXml, `${diagramTitle.toLowerCase().replace(/\s+/g, '-') || 'diagram'}.xml`);
  };

  const handleOpenExternal = () => {
    if (!isDrawioAllowed) {
      onLockTrigger?.('Open in Draw.io', 'BASIC');
      return;
    }
    const url = generateDrawioUrl(currentXml);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleImportClick = () => {
    setIsExportOpen(false);
    if (!isImportAllowed) {
      onLockTrigger?.('Project & File Import', 'BASIC');
      return;
    }
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isImportAllowed) {
      onLockTrigger?.('Project & File Import', 'BASIC');
      e.target.value = '';
      return;
    }
    const file = e.target.files?.[0];
    if (file && onImportFile) onImportFile(file);
    e.target.value = '';
  };

  const handleXmlClick = () => {
    setIsExportOpen(false);
    if (currentPlan === 'TRIAL') {
      onLockTrigger?.('Raw XML Inspector & Editor', 'BASIC');
      return;
    }
    onOpenXmlEditor();
  };

  const handleExportPng = () => {
    setIsExportOpen(false);
    if (!currentXml || pngExporting) return;
    if (!isExportAllowed) {
      onLockTrigger?.('Export PNG Diagrams', 'BASIC');
      return;
    }
    setPngExporting(true);

    const onExportReceived = (event: MessageEvent) => {
      if (!event.data || typeof event.data !== 'string') return;
      try {
        const data = JSON.parse(event.data);
        if (data.event === 'export' && data.data) {
          window.removeEventListener('message', onExportReceived);
          setPngExporting(false);

          let dataUrl = data.data;
          if (!dataUrl.startsWith('data:')) {
            dataUrl = `data:image/${data.format || 'png'};base64,${data.data}`;
          }

          const filename = `${diagramTitle.toLowerCase().replace(/\s+/g, '-') || 'diagram'}.${data.format || 'png'}`;
          const a = document.createElement('a');
          a.href = dataUrl;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }
      } catch {
        // Ignore non-json postMessages
      }
    };

    window.addEventListener('message', onExportReceived);

    const iframe = document.querySelector('iframe[title="Draw.io Diagram Editor"]') as HTMLIFrameElement;
    if (iframe?.contentWindow) {
      iframe.contentWindow.postMessage(
        JSON.stringify({
          action: 'export',
          format: 'png',
          xml: currentXml,
          scale: 2,
          transparent: false,
          border: 10
        }),
        '*'
      );
    }

    setTimeout(() => {
      window.removeEventListener('message', onExportReceived);
      setPngExporting(false);
    }, 6000);
  };

  const handleCopyLatex = async () => {
    if (!currentXml) return;
    if (!isExportAllowed) {
      setIsExportOpen(false);
      onLockTrigger?.('Export LaTeX / TikZ Code', 'BASIC');
      return;
    }

    try {
      const tikzCode = exportDiagramToTikz(currentXml, { theme: 'standard' });
      await navigator.clipboard.writeText(tikzCode);
      setCopiedLatex(true);
      setTimeout(() => {
        setCopiedLatex(false);
        setIsExportOpen(false);
      }, 1500);
    } catch (err) {
      console.error('Failed to copy LaTeX code:', err);
    }
  };

  const handleDownloadLatex = () => {
    setIsExportOpen(false);
    if (!currentXml) return;
    if (!isExportAllowed) {
      onLockTrigger?.('Export LaTeX / TikZ Code', 'BASIC');
      return;
    }

    try {
      const tikzCode = exportDiagramToTikz(currentXml, { theme: 'standard' });
      const blob = new Blob([tikzCode], { type: 'text/x-tex;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const filename = `${diagramTitle.toLowerCase().replace(/\s+/g, '-') || 'diagram'}.tex`;
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to download LaTeX file:', err);
    }
  };

  const handleDownloadSvg = () => {
    setIsExportOpen(false);
    if (!currentXml) return;
    if (!isExportAllowed) {
      onLockTrigger?.('Export Vector SVG', 'BASIC');
      return;
    }
    try {
      const svg = exportDiagramToSvg(currentXml, diagramTitle);
      const filename = `${diagramTitle.toLowerCase().replace(/\s+/g, '-') || 'diagram'}.svg`;
      downloadSvgFile(svg, filename);
    } catch (err) {
      console.error('Failed to export SVG file:', err);
    }
  };

  const handleTitleCommit = () => {
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== diagramTitle) {
      onRenameTitle?.(trimmed);
    }
    setIsEditingTitle(false);
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleTitleCommit();
    if (e.key === 'Escape') {
      setTitleDraft(diagramTitle);
      setIsEditingTitle(false);
    }
  };

  const getProviderName = () => {
    switch (config.provider) {
      case 'openrouter': return 'OpenRouter';
      case 'lmstudio': return 'LM Studio';
      case 'ollama': return 'Ollama';
      case 'gemini': return 'Gemini';
      case 'openai': return 'OpenAI';
      case 'groq': return 'Groq';
      case 'anthropic': return 'Claude';
      default: return 'Demo Mode';
    }
  };

  return (
    <header className="h-11 w-full max-w-full border-b border-slate-200 dark:border-[#27272a] bg-white dark:bg-black px-2.5 sm:px-4 flex items-center justify-between gap-2 z-30 select-none transition-colors shrink-0">
      <input
        ref={fileInputRef}
        type="file"
        accept=".drawio,.xml,.sql,.pdf,.docx,.txt,.md"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Left: Brand & Diagram Title */}
      <div className="flex items-center gap-2 shrink-0 min-w-0">
        <BrandLogo size="sm" showText={true} animated={false} />

        <div className="h-3.5 w-px bg-slate-200 dark:bg-[#27272a] mx-0.5 hidden sm:block" />

        {/* Editable Diagram Title */}
        <div className="hidden sm:flex items-center gap-1 group min-w-0">
          {isEditingTitle ? (
            <div className="flex items-center gap-1">
              <input
                ref={titleInputRef}
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={handleTitleCommit}
                onKeyDown={handleTitleKeyDown}
                className="text-xs font-medium text-slate-800 dark:text-[#f5f5f7] bg-white dark:bg-[#18181b] border border-[#0071e3] rounded px-1.5 py-0.5 outline-none w-36 max-w-[160px]"
                maxLength={60}
              />
              <button onClick={handleTitleCommit} className="p-0.5 rounded text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 transition">
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => { setTitleDraft(diagramTitle); setIsEditingTitle(false); }}
                className="p-0.5 rounded text-slate-400 hover:bg-slate-100 dark:hover:bg-[#27272a] transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => { setTitleDraft(diagramTitle); setIsEditingTitle(true); }}
              className="flex items-center gap-1 text-xs text-slate-700 dark:text-[#f5f5f7] font-normal hover:text-[#0071e3] transition group max-w-[130px] md:max-w-[200px]"
              title="Click to rename diagram"
            >
              <span className="truncate">{diagramTitle}</span>
              <Pencil className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 transition shrink-0" />
            </button>
          )}
        </div>
      </div>

      {/* Center: Command Search & Active Model Selector */}
      <div className="hidden md:flex items-center gap-2 min-w-0 shrink">
        {onOpenCommandPalette && (
          <button
            onClick={onOpenCommandPalette}
            className="flex items-center gap-1.5 px-2.5 py-1 h-7 rounded-md text-xs bg-slate-100 dark:bg-[#18181b] hover:bg-slate-200/80 dark:hover:bg-[#27272a] text-slate-500 dark:text-[#a1a1aa] border border-slate-200 dark:border-[#27272a] transition whitespace-nowrap"
            title="Open Command Palette (Ctrl+K)"
          >
            <Search className="w-3 h-3 shrink-0" />
            <span className="text-[11px] truncate max-w-[110px] lg:max-w-[150px]">Search commands...</span>
            <kbd className="text-[9px] font-mono px-1 py-0.2 rounded bg-white dark:bg-black border border-slate-300 dark:border-[#3f3f46] text-slate-500 dark:text-[#a1a1aa] shrink-0">
              Ctrl+K
            </kbd>
          </button>
        )}

        <button
          onClick={onOpenSettings}
          className="flex items-center gap-1.5 px-2 py-1 h-7 rounded-md text-xs font-normal bg-slate-100 dark:bg-[#18181b] hover:bg-slate-200 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#27272a] transition whitespace-nowrap shrink-0"
          title="Click to configure AI Model / Server"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
          <span className="font-medium text-slate-800 dark:text-[#f5f5f7] text-[11px]">{getProviderName()}</span>
          <span className="text-[10px] text-slate-500 dark:text-[#a1a1aa] font-mono max-w-[90px] xl:max-w-[140px] truncate hidden sm:inline" title={config.model}>
            ({config.model})
          </span>
        </button>

        {/* Canvas Engine Mode Toggle */}
        {onToggleCanvasMode && (
          <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a]">
            <button
              onClick={() => onToggleCanvasMode('precision')}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition ${
                canvasMode === 'precision'
                  ? 'bg-white dark:bg-[#27272a] text-cyan-600 dark:text-cyan-400 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
              title="Native Precision Canvas: Multi-route collision-free layout & animated data flows"
            >
              <Zap className="w-3 h-3 text-cyan-500" />
              <span>Precision Canvas</span>
            </button>
            <button
              onClick={() => onToggleCanvasMode('drawio')}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition ${
                canvasMode === 'drawio'
                  ? 'bg-white dark:bg-[#27272a] text-[#0071e3] shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
              title="Draw.io Manual Vector Editor"
            >
              <Layers className="w-3 h-3 text-[#0071e3]" />
              <span>Draw.io</span>
            </button>
          </div>
        )}
      </div>

      {/* Right: Streamlined Action Controls */}
      <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
        {/* Version History */}
        {onOpenHistory && (
          <button
            onClick={onOpenHistory}
            className="flex items-center gap-1 px-2 py-1 h-7 rounded-md text-xs bg-white dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#27272a] transition whitespace-nowrap"
            title="View Diagram Snapshots & History"
          >
            <History className="w-3.5 h-3.5 text-slate-600 dark:text-[#a1a1aa]" />
            <span className="hidden xl:inline text-[11px]">History</span>
            {historyCount > 0 && (
              <span className="text-[9.5px] px-1 rounded-full bg-slate-100 dark:bg-[#27272a] text-slate-600 dark:text-[#f5f5f7] font-mono font-bold">
                {historyCount}
              </span>
            )}
          </button>
        )}

        {/* Unified Export / File Menu Dropdown */}
        <div className="relative" ref={exportDropdownRef}>
          <button
            onClick={() => setIsExportOpen(!isExportOpen)}
            className="flex items-center gap-1.5 px-2.5 py-1 h-7 rounded-md text-xs font-medium bg-white dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#27272a] transition whitespace-nowrap"
            title="Export or Import Diagrams"
          >
            <Download className="w-3.5 h-3.5 text-slate-600 dark:text-[#a1a1aa]" />
            <span className="text-[11px]">{pngExporting ? 'Exporting…' : 'Export'}</span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {isExportOpen && (
            <div className="absolute right-0 mt-1.5 w-56 bg-white dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] rounded-xl shadow-2xl py-1.5 z-50 text-xs animate-in fade-in zoom-in-95">
              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#71717a]">
                Export Formats
              </div>

              {/* Download .drawio */}
              <button
                onClick={handleDownloadDrawio}
                className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition text-left"
              >
                <div className="flex items-center space-x-2">
                  <Download className="w-3.5 h-3.5 text-slate-500" />
                  <span>Download .drawio</span>
                </div>
                <kbd className="text-[9px] font-mono text-slate-400">Ctrl+S</kbd>
              </button>

              {/* Export Vector SVG */}
              <button
                onClick={handleDownloadSvg}
                disabled={!currentXml}
                className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition text-left disabled:opacity-50"
              >
                <div className="flex items-center space-x-2">
                  <Layers className="w-3.5 h-3.5 text-cyan-500" />
                  <span>Export Vector SVG</span>
                </div>
                <span className="text-[9px] font-mono text-cyan-500 font-semibold">Clean Vector</span>
              </button>

              {/* Export PNG */}
              <button
                onClick={handleExportPng}
                disabled={!currentXml || pngExporting}
                className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition text-left disabled:opacity-50"
              >
                <div className="flex items-center space-x-2">
                  <Image className="w-3.5 h-3.5 text-slate-500" />
                  <span>Export PNG Image</span>
                </div>
                <span className="text-[9px] font-mono text-slate-400">High-Res</span>
              </button>

              {/* Download XML */}
              <button
                onClick={handleDownloadXml}
                className="w-full flex items-center space-x-2 px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition text-left"
              >
                <FileDown className="w-3.5 h-3.5 text-slate-500" />
                <span>Download .xml File</span>
              </button>

              <div className="h-px bg-slate-100 dark:bg-[#27272a] my-1" />

              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#71717a] flex items-center justify-between">
                <span>Academic LaTeX / TikZ</span>
                <span className="text-[9px] font-normal text-indigo-500 dark:text-indigo-400">Overleaf Ready</span>
              </div>

              {/* Copy LaTeX (TikZ) */}
              <button
                onClick={handleCopyLatex}
                disabled={!currentXml}
                className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition text-left disabled:opacity-50"
              >
                <div className="flex items-center space-x-2">
                  {copiedLatex ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-indigo-500" />
                  )}
                  <span className={copiedLatex ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}>
                    {copiedLatex ? 'Copied to Clipboard!' : 'Copy LaTeX (TikZ) Code'}
                  </span>
                </div>
                <kbd className="text-[9px] font-mono text-slate-400">Overleaf</kbd>
              </button>

              {/* Download .tex */}
              <button
                onClick={handleDownloadLatex}
                disabled={!currentXml}
                className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition text-left disabled:opacity-50"
              >
                <div className="flex items-center space-x-2">
                  <FileText className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Download .tex File</span>
                </div>
                <span className="text-[9px] font-mono text-slate-400">IEEE/ACM</span>
              </button>

              {/* Open Interactive Studio */}
              {onOpenAcademicTikz && (
                <button
                  onClick={() => {
                    setIsExportOpen(false);
                    onOpenAcademicTikz();
                  }}
                  disabled={!currentXml}
                  className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-slate-700 dark:text-[#f5f5f7] transition text-left disabled:opacity-50"
                >
                  <div className="flex items-center space-x-2">
                    <GraduationCap className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span className="font-medium text-indigo-600 dark:text-indigo-400">LaTeX / TikZ Studio</span>
                  </div>
                  <span className="text-[9px] font-bold px-1 rounded bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300">
                    Pro
                  </span>
                </button>
              )}

              <div className="h-px bg-slate-100 dark:bg-[#27272a] my-1" />

              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#71717a]">
                Enterprise Suite (5 Pillars)
              </div>

              {/* Living Simulator */}
              {onOpenSimulator && (
                <button
                  onClick={() => {
                    setIsExportOpen(false);
                    onOpenSimulator();
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-amber-50 dark:hover:bg-amber-950/30 text-slate-700 dark:text-[#f5f5f7] transition text-left"
                >
                  <div className="flex items-center space-x-2">
                    <Activity className="w-3.5 h-3.5 text-amber-500" />
                    <span>Living Simulator & Cost Engine</span>
                  </div>
                  <span className="text-[9px] font-mono text-amber-500 font-bold">SPOF & Cost</span>
                </button>
              )}

              {/* IaC Compiler */}
              {onOpenIacExport && (
                <button
                  onClick={() => {
                    setIsExportOpen(false);
                    onOpenIacExport();
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 text-slate-700 dark:text-[#f5f5f7] transition text-left"
                >
                  <div className="flex items-center space-x-2">
                    <Terminal className="w-3.5 h-3.5 text-indigo-500" />
                    <span>IaC Compiler (Terraform / K8s)</span>
                  </div>
                  <span className="text-[9px] font-mono text-indigo-500 font-bold">IaC</span>
                </button>
              )}

              {/* STRIDE Threat Modeling */}
              {onOpenThreatModeling && (
                <button
                  onClick={() => {
                    setIsExportOpen(false);
                    onOpenThreatModeling();
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-slate-700 dark:text-[#f5f5f7] transition text-left"
                >
                  <div className="flex items-center space-x-2">
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                    <span>STRIDE Threat Model & Compliance</span>
                  </div>
                  <span className="text-[9px] font-mono text-rose-500 font-bold">SOC2/HIPAA</span>
                </button>
              )}

              {/* Vector Studio */}
              {onOpenVectorStudio && (
                <button
                  onClick={() => {
                    setIsExportOpen(false);
                    onOpenVectorStudio();
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-cyan-50 dark:hover:bg-cyan-950/30 text-slate-700 dark:text-[#f5f5f7] transition text-left"
                >
                  <div className="flex items-center space-x-2">
                    <Maximize2 className="w-3.5 h-3.5 text-cyan-500" />
                    <span>Vector Studio (300 DPI & Search)</span>
                  </div>
                  <span className="text-[9px] font-mono text-cyan-500 font-bold">300 DPI</span>
                </button>
              )}

              {/* Whiteboard Rectifier */}
              {onOpenWhiteboardRectifier && (
                <button
                  onClick={() => {
                    setIsExportOpen(false);
                    onOpenWhiteboardRectifier();
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-violet-50 dark:hover:bg-violet-950/30 text-slate-700 dark:text-[#f5f5f7] transition text-left"
                >
                  <div className="flex items-center space-x-2">
                    <Camera className="w-3.5 h-3.5 text-violet-500" />
                    <span>Whiteboard & Sketch Rectifier</span>
                  </div>
                  <span className="text-[9px] font-mono text-violet-500 font-bold">AI Vision</span>
                </button>
              )}

              <div className="h-px bg-slate-100 dark:bg-[#27272a] my-1" />

              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#71717a]">
                Advanced Tools
              </div>

              {/* Architecture Diff Review */}
              {onOpenDiff && (
                <button
                  onClick={() => {
                    setIsExportOpen(false);
                    onOpenDiff();
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-slate-700 dark:text-[#f5f5f7] transition text-left"
                >
                  <div className="flex items-center space-x-2">
                    <GitCompare className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Visual Architecture Diff</span>
                  </div>
                  <span className="text-[9px] font-mono text-emerald-500 font-bold">Git Audit</span>
                </button>
              )}

              {/* Import Text / Code (Mermaid, PlantUML, DOT) */}
              {onOpenMermaidImport && (
                <button
                  onClick={() => {
                    setIsExportOpen(false);
                    onOpenMermaidImport();
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition text-left"
                >
                  <div className="flex items-center space-x-2">
                    <Code2 className="w-3.5 h-3.5 text-cyan-500" />
                    <span>Import Text / Code (Mermaid, PlantUML, DOT)</span>
                  </div>
                  <span className="text-[9px] font-mono text-cyan-500">Universal</span>
                </button>
              )}

              {/* XML Editor */}
              <button
                onClick={handleXmlClick}
                className="w-full flex items-center space-x-2 px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition text-left"
              >
                <Code2 className="w-3.5 h-3.5 text-indigo-500" />
                <span>Raw XML Inspector</span>
              </button>

              {/* Import File */}
              {onImportFile && (
                <button
                  onClick={handleImportClick}
                  className="w-full flex items-center space-x-2 px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition text-left"
                >
                  <Upload className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Import Diagram File</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Precision Layout Dropdown */}
        {onApplyPrecisionLayout && (
          <div className="relative" ref={layoutDropdownRef}>
            <button
              onClick={() => setIsLayoutOpen(!isLayoutOpen)}
              disabled={!currentXml}
              className="flex items-center gap-1.5 px-2.5 py-1 h-7 rounded-md text-xs font-medium bg-white dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#27272a] transition whitespace-nowrap disabled:opacity-50"
              title="Apply Mathematical Collision-Free Layout (ELK Engine)"
            >
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span className="hidden lg:inline text-[11px]">Precision Layout</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {isLayoutOpen && (
              <div className="absolute right-0 mt-1.5 w-64 bg-white dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] rounded-xl shadow-2xl py-1.5 z-50 text-xs animate-in fade-in zoom-in-95">
                <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#71717a] flex items-center justify-between">
                  <span>Layout Algorithms</span>
                  <span className="text-[9px] font-mono text-cyan-500">ELK Engine</span>
                </div>

                <button
                  onClick={() => {
                    setIsLayoutOpen(false);
                    onApplyPrecisionLayout('layered');
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition text-left"
                >
                  <div className="flex items-center space-x-2">
                    <Zap className="w-3.5 h-3.5 text-cyan-400" />
                    <div>
                      <div className="font-medium text-[11.5px]">ELK Layered (Sugiyama)</div>
                      <div className="text-[10px] text-slate-400">Hierarchical DAG with crossing minimization</div>
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setIsLayoutOpen(false);
                    onApplyPrecisionLayout('orthogonal');
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition text-left"
                >
                  <div className="flex items-center space-x-2">
                    <Layers className="w-3.5 h-3.5 text-blue-400" />
                    <div>
                      <div className="font-medium text-[11.5px]">ELK Orthogonal Architecture</div>
                      <div className="text-[10px] text-slate-400">Clean 90° Manhattan collision-free routing</div>
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setIsLayoutOpen(false);
                    onApplyPrecisionLayout('mrtree');
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] transition text-left"
                >
                  <div className="flex items-center space-x-2">
                    <LayoutGrid className="w-3.5 h-3.5 text-emerald-400" />
                    <div>
                      <div className="font-medium text-[11.5px]">ELK Tree Hierarchy</div>
                      <div className="text-[10px] text-slate-400">Optimal compact tree distribution</div>
                    </div>
                  </div>
                </button>

                <div className="h-px bg-slate-100 dark:bg-[#27272a] my-1" />

                <button
                  onClick={() => {
                    setIsLayoutOpen(false);
                    onApplyPrecisionLayout('academic');
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-slate-700 dark:text-[#f5f5f7] transition text-left"
                >
                  <div className="flex items-center space-x-2">
                    <GraduationCap className="w-3.5 h-3.5 text-indigo-400" />
                    <div>
                      <div className="font-medium text-[11.5px] text-indigo-500 dark:text-indigo-400">Academic Strict 8-Stage</div>
                      <div className="text-[10px] text-slate-400">Eades cycle breaking & barycentric sweep</div>
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Live Multiplayer Collaborators Badge */}
        {collaborators.length > 0 && (
          <div className="flex items-center -space-x-1.5 px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/40 rounded-full border border-emerald-200 dark:border-emerald-800/40" title={`${collaborators.length} collaborator(s) online`}>
            <div className="flex items-center space-x-1 mr-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
              <Users className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping inline-block" />
              <span className="hidden md:inline">{collaborators.length} live</span>
            </div>
            {collaborators.slice(0, 3).map((collab) => (
              <div
                key={collab.id}
                className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white border-2 border-white dark:border-[#18181b] shadow-xs"
                style={{ backgroundColor: collab.color }}
                title={collab.name}
              >
                {collab.name.charAt(0).toUpperCase()}
              </div>
            ))}
            {collaborators.length > 3 && (
              <div className="w-5 h-5 rounded-full bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-white flex items-center justify-center text-[9px] font-bold border-2 border-white dark:border-[#18181b]">
                +{collaborators.length - 3}
              </div>
            )}
          </div>
        )}

        {/* Open in Draw.io */}
        <button
          onClick={handleOpenExternal}
          className="flex items-center gap-1.5 px-2.5 py-1 h-7 rounded-md text-xs font-medium bg-[#0071e3] hover:bg-[#0077ed] text-white transition whitespace-nowrap shadow-xs"
          title="Open directly in official diagrams.net web app"
        >
          <ExternalLink className="w-3 h-3" />
          <span className="hidden sm:inline text-[11px]">Open in Draw.io</span>
        </button>

        {/* Update available badge */}
        {updateInfo?.hasUpdate && (
          <button
            onClick={onOpenSettings}
            className="flex items-center gap-1 px-2 py-1 h-7 rounded-md text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white transition shadow-xs animate-pulse whitespace-nowrap"
            title={`Update v${updateInfo.latestVersion} available!`}
          >
            <Download className="w-3 h-3" />
            <span className="text-[10px]">v{updateInfo.latestVersion}</span>
          </button>
        )}

        {/* Settings Gear */}
        <button
          onClick={onOpenSettings}
          className="p-1.5 h-7 w-7 rounded-md text-slate-600 dark:text-[#a1a1aa] hover:text-slate-900 dark:hover:text-[#f5f5f7] hover:bg-slate-100 dark:hover:bg-[#27272a] border border-slate-200 dark:border-[#27272a] transition flex items-center justify-center shrink-0"
          title="Settings (AI Models, Theme, Scale, Tools) (Ctrl+,)"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>

        {/* Google User Profile Dropdown */}
        <UserProfileDropdown
          user={user}
          currentPlan={currentPlan as PlanType}
          isSyncing={isSyncing}
          cloudDiagramCount={cloudDiagramCount}
          onOpenCloudDiagrams={onOpenCloudDiagrams || (() => {})}
          onOpenPricing={onOpenPricing}
          onOpenAuth={onOpenAuth}
          onOpenAccount={onOpenAccount}
          onLockTrigger={onLockTrigger}
          onOpenSupport={() => {
            if (currentPlan === 'TRIAL') {
              onLockTrigger?.('Dedicated Customer Support & Helpdesk', 'BASIC');
              return;
            }
            onOpenSupport?.();
          }}
        />
      </div>
    </header>
  );
};
