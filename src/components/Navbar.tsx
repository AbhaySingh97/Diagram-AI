import React from 'react';
import {
  Settings,
  Download,
  ExternalLink,
  Code2,
  LayoutGrid,
  FileDown,
  Layers
} from 'lucide-react';
import type { LLMConfig } from '../types';
import { downloadDrawioFile, downloadXmlFile, generateDrawioUrl } from '../services/xmlParser';

interface NavbarProps {
  currentXml: string;
  diagramTitle: string;
  config: LLMConfig;
  onOpenSettings: () => void;
  onOpenXmlEditor: () => void;
  onOpenTemplates: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentXml,
  diagramTitle,
  config,
  onOpenSettings,
  onOpenXmlEditor,
  onOpenTemplates,
}) => {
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
    <header className="h-12 border-b border-slate-200 bg-white px-4 flex items-center justify-between z-30 select-none">
      {/* Brand & Diagram Title */}
      <div className="flex items-center space-x-3">
        <div className="flex items-center space-x-2">
          {/* Native Draw.io orange/blue flat shape logo */}
          <div className="w-6 h-6 rounded bg-[#f08705] flex items-center justify-center text-white">
            <Layers className="w-3.5 h-3.5" />
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="font-semibold text-sm tracking-tight text-slate-800">
              Draw.io AI
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
              v1.0.2
            </span>
          </div>
        </div>

        <div className="h-4 w-px bg-slate-200 mx-1" />

        {/* Current Diagram Title */}
        <div className="hidden md:flex items-center text-xs text-slate-500 font-normal truncate max-w-xs">
          <span className="truncate text-slate-700">{diagramTitle}</span>
        </div>
      </div>

      {/* Center / Status */}
      <div className="flex items-center space-x-2">
        <button
          onClick={onOpenSettings}
          className="flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs font-normal bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition"
          title="Click to configure AI Model / Server"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
          <span className="font-medium text-slate-800">{getProviderName()}</span>
          <span className="text-[11px] text-slate-500 font-mono max-w-[160px] truncate" title={config.model}>
            ({config.model})
          </span>
        </button>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center space-x-1.5">
        <button
          onClick={onOpenTemplates}
          className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-normal bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition"
          title="Browse preset templates"
        >
          <LayoutGrid className="w-3.5 h-3.5 text-slate-600" />
          <span className="hidden sm:inline">Templates</span>
        </button>

        <button
          onClick={onOpenXmlEditor}
          className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-normal bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition"
          title="View and edit raw Draw.io XML"
        >
          <Code2 className="w-3.5 h-3.5 text-slate-600" />
          <span className="hidden sm:inline">XML</span>
        </button>

        <div className="h-4 w-px bg-slate-200 mx-0.5" />

        {/* Download Group */}
        <div className="flex items-center rounded bg-white border border-slate-200 p-0.5">
          <button
            onClick={handleDownloadDrawio}
            className="flex items-center space-x-1 px-2 py-0.5 rounded text-xs font-normal text-slate-700 hover:bg-slate-100 transition"
            title="Download .drawio file"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span className="hidden md:inline">.drawio</span>
          </button>
          <button
            onClick={handleDownloadXml}
            className="flex items-center space-x-1 px-1.5 py-0.5 rounded text-xs font-normal text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition"
            title="Download .xml file"
          >
            <FileDown className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Open in Diagrams.net external */}
        <button
          onClick={handleOpenExternal}
          className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-medium bg-[#29b5e8] hover:bg-[#1ea1d4] text-white transition"
          title="Open directly in official diagrams.net web app"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Open in Draw.io</span>
        </button>

        {/* Settings Button */}
        <button
          onClick={onOpenSettings}
          className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition"
          title="AI &amp; Server Settings"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
