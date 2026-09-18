import React, { useState, useEffect, useRef } from 'react';
import {
  Settings,
  Download,
  ExternalLink,
  Code2,
  LayoutGrid,
  FileDown,
  Layers,
  Palette,
  History,
  Search,
  Upload,
  ChevronDown
} from 'lucide-react';
import type { LLMConfig, AppUpdateInfo, ColorPalette } from '../types';
import { downloadDrawioFile, downloadXmlFile, generateDrawioUrl, COLOR_PALETTES } from '../services/xmlParser';
import { checkForAppUpdate, CURRENT_APP_VERSION } from '../services/updateService';

interface NavbarProps {
  currentXml: string;
  diagramTitle: string;
  config: LLMConfig;
  historyCount?: number;
  onOpenSettings: () => void;
  onOpenXmlEditor: () => void;
  onOpenTemplates: () => void;
  onOpenHistory?: () => void;
  onOpenCommandPalette?: () => void;
  onApplyPalette?: (palette: ColorPalette) => void;
  onImportFile?: (file: File) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentXml,
  diagramTitle,
  config,
  historyCount = 0,
  onOpenSettings,
  onOpenXmlEditor,
  onOpenTemplates,
  onOpenHistory,
  onOpenCommandPalette,
  onApplyPalette,
  onImportFile,
}) => {
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const paletteRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    checkForAppUpdate(CURRENT_APP_VERSION).then((info) => {
      if (info.hasUpdate) {
        setUpdateInfo(info);
      }
    });
  }, []);

  // Close palette dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (paletteRef.current && !paletteRef.current.contains(e.target as Node)) {
        setIsPaletteOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleDownloadDrawio = () => {
    downloadDrawioFile(currentXml, `${diagramTitle.toLowerCase().replace(/\s+/g, '-') || 'diagram'}.drawio`);
  };

  const handleDownloadXml = () => {
    downloadXmlFile(currentXml, `${diagramTitle.toLowerCase().replace(/\s+/g, '-') || 'diagram'}.xml`);
  };

  const handleOpenExternal = () => {
    const url = generateDrawioUrl(currentXml);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onImportFile) {
      onImportFile(file);
    }
    e.target.value = '';
  };

  const getProviderName = () => {
    switch (config.provider) {
      case 'openrouter':
        return 'OpenRouter';
      case 'lmstudio':
        return 'LM Studio';
      case 'ollama':
        return 'Ollama';
      case 'gemini':
        return 'Gemini';
      case 'openai':
        return 'OpenAI';
      case 'groq':
        return 'Groq';
      case 'anthropic':
        return 'Claude';
      default:
        return 'Demo Mode';
    }
  };

  return (
    <header className="h-12 border-b border-slate-200 dark:border-[#27272a] bg-white dark:bg-black px-3 md:px-4 flex items-center justify-between z-30 select-none transition-colors">
      <input
        ref={fileInputRef}
        type="file"
        accept=".drawio,.xml,.sql"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Brand & Diagram Title */}
      <div className="flex items-center space-x-3">
        <div className="flex items-center space-x-2">
          {/* Draw.io AI Brand Logo */}
          <div className="w-6 h-6 rounded bg-[#f08705] flex items-center justify-center text-white shadow-xs">
            <Layers className="w-3.5 h-3.5" />
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="font-semibold text-sm tracking-tight text-slate-800 dark:text-[#f5f5f7]">
              Draw.io AI
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#18181b] text-slate-600 dark:text-[#a1a1aa] border border-slate-200 dark:border-[#27272a]">
              v{CURRENT_APP_VERSION}
            </span>
          </div>
        </div>

        <div className="h-4 w-px bg-slate-200 dark:bg-[#27272a] mx-1 hidden sm:block" />

        {/* Current Diagram Title */}
        <div className="hidden md:flex items-center text-xs text-slate-500 dark:text-[#a1a1aa] font-normal truncate max-w-xs">
          <span className="truncate text-slate-700 dark:text-[#f5f5f7]">{diagramTitle}</span>
        </div>
      </div>

      {/* Center: Command Search Bar + Provider Status */}
      <div className="flex items-center space-x-2">
        {onOpenCommandPalette && (
          <button
            onClick={onOpenCommandPalette}
            className="hidden md:flex items-center space-x-2 px-3 py-1 rounded-lg text-xs bg-slate-100 dark:bg-[#18181b] hover:bg-slate-200/80 dark:hover:bg-[#27272a] text-slate-500 dark:text-[#a1a1aa] border border-slate-200 dark:border-[#27272a] transition"
            title="Open Command Palette (Ctrl+K)"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="text-xs">Quick search commands & templates...</span>
            <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white dark:bg-black border border-slate-300 dark:border-[#3f3f46] text-slate-600 dark:text-[#a1a1aa]">
              Ctrl+K
            </kbd>
          </button>
        )}

        <button
          onClick={onOpenSettings}
          className="flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs font-normal bg-slate-100 dark:bg-[#18181b] hover:bg-slate-200 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#27272a] transition"
          title="Click to configure AI Model / Server"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
          <span className="font-medium text-slate-800 dark:text-[#f5f5f7]">{getProviderName()}</span>
          <span className="text-[11px] text-slate-500 dark:text-[#a1a1aa] font-mono max-w-[120px] truncate hidden sm:inline" title={config.model}>
            ({config.model})
          </span>
        </button>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center space-x-1.5">
        {/* Templates */}
        <button
          onClick={onOpenTemplates}
          className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-normal bg-white dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#27272a] transition"
          title="Browse preset templates"
        >
          <LayoutGrid className="w-3.5 h-3.5 text-slate-600 dark:text-[#a1a1aa]" />
          <span className="hidden sm:inline">Templates</span>
        </button>

        {/* Color Palette Switcher Dropdown */}
        {onApplyPalette && (
          <div className="relative" ref={paletteRef}>
            <button
              onClick={() => setIsPaletteOpen(!isPaletteOpen)}
              className="flex items-center space-x-1 px-2 py-1 rounded text-xs font-normal bg-white dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#27272a] transition"
              title="Apply color theme palette to diagram"
            >
              <Palette className="w-3.5 h-3.5 text-slate-600 dark:text-[#a1a1aa]" />
              <span className="hidden lg:inline">Theme</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {isPaletteOpen && (
              <div className="absolute right-0 mt-1 w-48 bg-white dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] rounded-lg shadow-xl py-1 z-50 text-xs animate-in fade-in zoom-in-95">
                <div className="px-3 py-1.5 text-[10px] font-semibold text-slate-400 dark:text-[#a1a1aa] uppercase tracking-wider border-b border-slate-100 dark:border-[#27272a]">
                  Diagram Themes
                </div>
                {(Object.entries(COLOR_PALETTES) as [ColorPalette, typeof COLOR_PALETTES[ColorPalette]][]).map(([key, pal]) => (
                  <button
                    key={key}
                    onClick={() => {
                      onApplyPalette(key);
                      setIsPaletteOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#27272a] text-left transition"
                  >
                    <span className="text-slate-700 dark:text-[#f5f5f7]">{pal.name}</span>
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-[#3f3f46] shrink-0"
                      style={{ backgroundColor: pal.bgHex }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Version History Button */}
        {onOpenHistory && (
          <button
            onClick={onOpenHistory}
            className="flex items-center space-x-1 px-2 py-1 rounded text-xs font-normal bg-white dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#27272a] transition"
            title="View Diagram Snapshots & History"
          >
            <History className="w-3.5 h-3.5 text-slate-600 dark:text-[#a1a1aa]" />
            <span className="hidden lg:inline">History</span>
            {historyCount > 0 && (
              <span className="text-[10px] px-1 rounded-full bg-slate-100 dark:bg-[#27272a] text-slate-600 dark:text-[#f5f5f7] font-mono">
                {historyCount}
              </span>
            )}
          </button>
        )}

        {/* XML Editor */}
        <button
          onClick={onOpenXmlEditor}
          className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-normal bg-white dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#27272a] transition"
          title="View and edit raw Draw.io XML"
        >
          <Code2 className="w-3.5 h-3.5 text-slate-600 dark:text-[#a1a1aa]" />
          <span className="hidden sm:inline">XML</span>
        </button>

        {/* Import File */}
        {onImportFile && (
          <button
            onClick={() => fileInputRef.current?.click()}
            className="p-1.5 rounded text-slate-600 dark:text-[#a1a1aa] hover:bg-slate-100 dark:hover:bg-[#27272a] border border-slate-200 dark:border-[#27272a] transition"
            title="Import .drawio or .xml file"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
        )}

        <div className="h-4 w-px bg-slate-200 dark:bg-[#27272a] mx-0.5" />

        {/* Download Group */}
        <div className="flex items-center rounded bg-white dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] p-0.5">
          <button
            onClick={handleDownloadDrawio}
            className="flex items-center space-x-1 px-2 py-0.5 rounded text-xs font-normal text-slate-700 dark:text-[#f5f5f7] hover:bg-slate-100 dark:hover:bg-[#27272a] transition"
            title="Download .drawio file (Ctrl+S)"
          >
            <Download className="w-3.5 h-3.5 text-slate-600 dark:text-[#a1a1aa]" />
            <span className="hidden md:inline">.drawio</span>
          </button>
          <button
            onClick={handleDownloadXml}
            className="flex items-center space-x-1 px-1.5 py-0.5 rounded text-xs font-normal text-slate-500 dark:text-[#a1a1aa] hover:bg-slate-100 dark:hover:bg-[#27272a] hover:text-slate-800 dark:hover:text-[#f5f5f7] transition"
            title="Download .xml file"
          >
            <FileDown className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Open in Diagrams.net external */}
        <button
          onClick={handleOpenExternal}
          className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-medium bg-[#0071e3] hover:bg-[#0077ed] text-white transition"
          title="Open directly in official diagrams.net web app"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Open in Draw.io</span>
        </button>

        {updateInfo?.hasUpdate && (
          <button
            onClick={onOpenSettings}
            className="flex items-center space-x-1 px-2 py-1 rounded text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white transition shadow-xs animate-pulse"
            title={`Update v${updateInfo.latestVersion} available! Click to open settings and download.`}
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Update:</span>
            <span>v{updateInfo.latestVersion}</span>
          </button>
        )}

        {/* Settings Button */}
        <button
          onClick={onOpenSettings}
          className="p-1.5 rounded text-slate-600 dark:text-[#a1a1aa] hover:text-slate-900 dark:hover:text-[#f5f5f7] hover:bg-slate-100 dark:hover:bg-[#27272a] transition"
          title="AI & Server Settings (Ctrl+,)"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
