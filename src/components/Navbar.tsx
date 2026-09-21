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
  Cloud,
  Headphones
} from 'lucide-react';
import type { LLMConfig, AppUpdateInfo, PlanType } from '../types';
import type { User } from 'firebase/auth';
import { downloadDrawioFile, downloadXmlFile, generateDrawioUrl } from '../services/xmlParser';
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
  onOpenSettings: () => void;
  onOpenXmlEditor: () => void;
  onOpenTemplates?: () => void;
  onOpenHistory?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenCloudDiagrams?: () => void;
  onOpenPricing?: () => void;
  onOpenSupport?: () => void;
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
  onOpenSettings,
  onOpenXmlEditor,
  onOpenHistory,
  onOpenCommandPalette,
  onOpenCloudDiagrams,
  onOpenPricing,
  onOpenSupport,
  onImportFile,
  onRenameTitle,
  onLockTrigger,
}) => {
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(diagramTitle);
  const [pngExporting, setPngExporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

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

  const isExportAllowed = currentPlan !== 'TRIAL';
  const isDrawioAllowed = currentPlan !== 'TRIAL';
  const isImportAllowed = currentPlan !== 'TRIAL';

  const handleDownloadDrawio = () => {
    if (!isExportAllowed) {
      onLockTrigger?.('Export .drawio Diagrams', 'BASIC');
      return;
    }
    downloadDrawioFile(currentXml, `${diagramTitle.toLowerCase().replace(/\s+/g, '-') || 'diagram'}.drawio`);
  };

  const handleDownloadXml = () => {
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

  const handleExportPng = () => {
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

  const handleXmlClick = () => {
    if (currentPlan === 'TRIAL') {
      onLockTrigger?.('Raw XML Inspector & Editor', 'BASIC');
      return;
    }
    onOpenXmlEditor();
  };

  return (
    <header className="h-11 w-full max-w-full border-b border-slate-200 dark:border-[#27272a] bg-white dark:bg-black px-2.5 sm:px-3.5 flex items-center justify-between gap-1.5 z-30 select-none transition-colors shrink-0 overflow-hidden whitespace-nowrap">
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
              className="flex items-center gap-1 text-xs text-slate-700 dark:text-[#f5f5f7] font-normal hover:text-[#0071e3] transition group max-w-[120px] md:max-w-[180px]"
              title="Click to rename diagram"
            >
              <span className="truncate">{diagramTitle}</span>
              <Pencil className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 transition shrink-0" />
            </button>
          )}
        </div>
      </div>

      {/* Center: Command Search & Model Selector */}
      <div className="hidden lg:flex items-center gap-1.5 min-w-0 shrink">
        {onOpenCommandPalette && (
          <button
            onClick={onOpenCommandPalette}
            className="flex items-center gap-1.5 px-2.5 py-1 h-7 rounded-md text-xs bg-slate-100 dark:bg-[#18181b] hover:bg-slate-200/80 dark:hover:bg-[#27272a] text-slate-500 dark:text-[#a1a1aa] border border-slate-200 dark:border-[#27272a] transition whitespace-nowrap"
            title="Open Command Palette (Ctrl+K)"
          >
            <Search className="w-3 h-3 shrink-0" />
            <span className="text-[11px] truncate max-w-[130px] xl:max-w-[190px]">Search commands...</span>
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
          <span className="text-[10px] text-slate-500 dark:text-[#a1a1aa] font-mono max-w-[80px] xl:max-w-[130px] truncate hidden sm:inline" title={config.model}>
            ({config.model})
          </span>
        </button>
      </div>

      {/* Right: Action Buttons */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 whitespace-nowrap">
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
              <span className="text-[9.5px] px-1 rounded-full bg-slate-100 dark:bg-[#27272a] text-slate-600 dark:text-[#f5f5f7] font-mono">
                {historyCount}
              </span>
            )}
          </button>
        )}

        {/* Export PNG */}
        {currentXml && (
          <button
            onClick={handleExportPng}
            disabled={pngExporting}
            className="flex items-center gap-1 px-2 py-1 h-7 rounded-md text-xs bg-white dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#27272a] transition disabled:opacity-50 whitespace-nowrap"
            title="Export as PNG image"
          >
            <Image className="w-3.5 h-3.5 text-slate-600 dark:text-[#a1a1aa]" />
            <span className="hidden sm:inline text-[11px]">{pngExporting ? 'PNG…' : 'PNG'}</span>
          </button>
        )}

        {/* XML Editor */}
        <button
          onClick={handleXmlClick}
          className="flex items-center gap-1 px-2 py-1 h-7 rounded-md text-xs bg-white dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#27272a] transition whitespace-nowrap"
          title="View and edit raw Draw.io XML"
        >
          <Code2 className="w-3.5 h-3.5 text-slate-600 dark:text-[#a1a1aa]" />
          <span className="hidden sm:inline text-[11px]">XML</span>
        </button>

        {/* Import File */}
        {onImportFile && (
          <button
            onClick={handleImportClick}
            className="p-1.5 h-7 w-7 rounded-md text-slate-600 dark:text-[#a1a1aa] hover:bg-slate-100 dark:hover:bg-[#27272a] border border-slate-200 dark:border-[#27272a] transition flex items-center justify-center"
            title="Import file (.drawio, .xml, .pdf, .docx, .txt)"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Download Group (.drawio + .xml) */}
        <div className="flex items-center rounded-md bg-white dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] p-0.5 h-7">
          <button
            onClick={handleDownloadDrawio}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] text-slate-700 dark:text-[#f5f5f7] hover:bg-slate-100 dark:hover:bg-[#27272a] transition whitespace-nowrap"
            title="Download .drawio file (Ctrl+S)"
          >
            <Download className="w-3 h-3 text-slate-600 dark:text-[#a1a1aa]" />
            <span className="hidden md:inline">.drawio</span>
          </button>
          <button
            onClick={handleDownloadXml}
            className="flex items-center px-1 py-0.5 rounded text-[11px] text-slate-500 dark:text-[#a1a1aa] hover:bg-slate-100 dark:hover:bg-[#27272a] hover:text-slate-800 dark:hover:text-[#f5f5f7] transition"
            title="Download .xml file"
          >
            <FileDown className="w-3 h-3" />
          </button>
        </div>

        {/* Open in Draw.io */}
        <button
          onClick={handleOpenExternal}
          className="flex items-center gap-1 px-2.5 py-1 h-7 rounded-md text-xs font-medium bg-[#0071e3] hover:bg-[#0077ed] text-white transition whitespace-nowrap"
          title="Open directly in official diagrams.net web app"
        >
          <ExternalLink className="w-3 h-3" />
          <span className="hidden sm:inline text-[11px]">Open in Draw.io</span>
        </button>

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

        {/* Subscription Plan Badge */}
        {onOpenPricing && (
          <button
            onClick={onOpenPricing}
            className={`flex items-center gap-1 px-2 py-0.5 h-7 rounded-md text-[10px] font-bold transition shadow-xs whitespace-nowrap ${
              currentPlan === 'PREMIUM'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white'
                : currentPlan === 'ENGINEER'
                ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white'
                : currentPlan === 'BASIC'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-[#18181b] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#27272a]'
            }`}
            title="Manage Subscription & Billing"
          >
            <span className="uppercase tracking-wider">{currentPlan}</span>
          </button>
        )}

        {/* Customer Support */}
        {onOpenSupport && (
          <button
            onClick={() => {
              if (currentPlan === 'TRIAL') {
                onLockTrigger?.('Dedicated Customer Support & Helpdesk', 'BASIC');
                return;
              }
              onOpenSupport();
            }}
            className="p-1.5 h-7 w-7 rounded-md text-slate-600 dark:text-[#a1a1aa] hover:text-slate-900 dark:hover:text-[#f5f5f7] hover:bg-slate-100 dark:hover:bg-[#27272a] transition relative flex items-center justify-center"
            title={
              currentPlan === 'TRIAL'
                ? 'Customer Support via Gmail (Paid Users Only - Locked)'
                : 'Customer Support via Gmail'
            }
          >
            <Headphones className="w-3.5 h-3.5" />
            {currentPlan === 'TRIAL' && (
              <span className="absolute -top-0.5 -right-0.5 text-[7px] bg-amber-500 text-white rounded-full px-0.5 font-bold leading-none">
                🔒
              </span>
            )}
          </button>
        )}

        {/* Settings */}
        <button
          onClick={onOpenSettings}
          className="p-1.5 h-7 w-7 rounded-md text-slate-600 dark:text-[#a1a1aa] hover:text-slate-900 dark:hover:text-[#f5f5f7] hover:bg-slate-100 dark:hover:bg-[#27272a] transition flex items-center justify-center"
          title="AI, Cloud & Server Settings (Ctrl+,)"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>

        {/* Cloud diagram count badge */}
        {user && cloudDiagramCount > 0 && onOpenCloudDiagrams && (
          <button
            onClick={() => {
              if (currentPlan === 'TRIAL') {
                onLockTrigger?.('My Cloud Diagrams Vault & Cloud Sync', 'PREMIUM');
                return;
              }
              onOpenCloudDiagrams();
            }}
            className="flex items-center gap-1 px-1.5 py-0.5 h-7 rounded-md text-xs bg-white dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-600 dark:text-[#a1a1aa] transition whitespace-nowrap"
            title="My Cloud Diagrams"
          >
            <Cloud className="w-3 h-3" />
            <span className="text-[10px] font-mono font-bold text-[#0071e3]">{cloudDiagramCount}</span>
          </button>
        )}

        {/* Google User Profile Dropdown */}
        <UserProfileDropdown
          user={user}
          currentPlan={currentPlan as PlanType}
          isSyncing={isSyncing}
          cloudDiagramCount={cloudDiagramCount}
          onOpenCloudDiagrams={onOpenCloudDiagrams || (() => {})}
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
