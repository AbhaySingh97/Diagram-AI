import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  LayoutGrid,
  Code2,
  Settings,
  Download,
  ExternalLink,
  Plus,
  Layers,
  History,
  Zap,
  ArrowRight,
  FileText,
  Copy,
  GraduationCap,
  Activity,
  ShieldAlert,
  Terminal,
  Camera,
  Maximize2,
  GitCompare
} from 'lucide-react';
import type { ColorPalette } from '../types';
import { SAMPLE_TEMPLATES } from '../services/sampleDiagrams';

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNewDiagram: () => void;
  onOpenTemplates: () => void;
  onOpenXmlEditor: () => void;
  onOpenSettings: () => void;
  onOpenHistory: () => void;
  onDownloadDrawio: () => void;
  onDownloadXml: () => void;
  onDownloadSvg?: () => void;
  onCopyLatex?: () => void;
  onDownloadLatex?: () => void;
  onOpenAcademicTikz?: () => void;
  onOpenMermaidImport?: () => void;
  onOpenSimulator?: () => void;
  onOpenIacExport?: () => void;
  onOpenThreatModeling?: () => void;
  onOpenVectorStudio?: () => void;
  onOpenWhiteboardRectifier?: () => void;
  onOpenDiff?: () => void;
  onApplyPrecisionLayout?: (algorithm: 'layered' | 'orthogonal' | 'mrtree' | 'academic') => void;
  onOpenExternal: () => void;
  onApplyPalette?: (palette: ColorPalette) => void;
  onSelectTemplate: (template: any) => void;
  onToggleSidebar: () => void;
  onToggleCanvasMode?: (mode: 'precision' | 'drawio') => void;
}

interface CommandItem {
  id: string;
  title: string;
  category: 'Actions' | 'Layout' | 'Palettes' | 'Templates' | 'View' | 'Enterprise';
  icon: React.ReactNode;
  shortcut?: string;
  action: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  onNewDiagram,
  onOpenTemplates,
  onOpenXmlEditor,
  onOpenSettings,
  onOpenHistory,
  onDownloadDrawio,
  onDownloadXml,
  onDownloadSvg,
  onCopyLatex,
  onDownloadLatex,
  onOpenAcademicTikz,
  onOpenMermaidImport,
  onOpenSimulator,
  onOpenIacExport,
  onOpenThreatModeling,
  onOpenVectorStudio,
  onOpenWhiteboardRectifier,
  onOpenDiff,
  onApplyPrecisionLayout,
  onOpenExternal,
  onApplyPalette,
  onSelectTemplate,
  onToggleSidebar,
  onToggleCanvasMode,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const baseCommands: CommandItem[] = [
    {
      id: 'new-diag',
      title: 'New Blank Diagram',
      category: 'Actions',
      icon: <Plus className="w-4 h-4 text-emerald-500" />,
      shortcut: 'Alt+N',
      action: () => { onNewDiagram(); onClose(); }
    },
    {
      id: 'templates',
      title: 'Browse Template Gallery',
      category: 'Actions',
      icon: <LayoutGrid className="w-4 h-4 text-indigo-500" />,
      shortcut: 'Alt+T',
      action: () => { onOpenTemplates(); onClose(); }
    },
    {
      id: 'xml-editor',
      title: 'Open Raw XML Editor',
      category: 'Actions',
      icon: <Code2 className="w-4 h-4 text-amber-500" />,
      action: () => { onOpenXmlEditor(); onClose(); }
    },
    {
      id: 'history',
      title: 'View Diagram Version History & Timeline',
      category: 'Actions',
      icon: <History className="w-4 h-4 text-blue-500" />,
      shortcut: 'Ctrl+H',
      action: () => { onOpenHistory(); onClose(); }
    },
    {
      id: 'settings',
      title: 'AI Model & Server Settings',
      category: 'Actions',
      icon: <Settings className="w-4 h-4 text-slate-500" />,
      shortcut: 'Ctrl+,',
      action: () => { onOpenSettings(); onClose(); }
    },
    {
      id: 'canvas-precision',
      title: 'Canvas Mode: ⚡ Switch to Precision Multi-Route Canvas',
      category: 'View',
      icon: <Zap className="w-4 h-4 text-cyan-400" />,
      action: () => { onToggleCanvasMode?.('precision'); onClose(); }
    },
    {
      id: 'canvas-drawio',
      title: 'Canvas Mode: 🎨 Switch to Draw.io Vector Editor',
      category: 'View',
      icon: <Layers className="w-4 h-4 text-blue-500" />,
      action: () => { onToggleCanvasMode?.('drawio'); onClose(); }
    },
    {
      id: 'toggle-sidebar',
      title: 'Toggle Chat Sidebar (Zen Mode)',
      category: 'View',
      icon: <Layers className="w-4 h-4 text-cyan-500" />,
      shortcut: 'Ctrl+B',
      action: () => { onToggleSidebar(); onClose(); }
    },
    {
      id: 'living-simulator',
      title: '⚡ Living Architecture Simulator: SPOF, Chaos & Cost Prediction',
      category: 'Enterprise',
      icon: <Activity className="w-4 h-4 text-amber-500" />,
      action: () => { onOpenSimulator?.(); onClose(); }
    },
    {
      id: 'iac-compiler',
      title: '💻 IaC Compiler: Terraform HCL, Docker Compose & Helm Values',
      category: 'Enterprise',
      icon: <Terminal className="w-4 h-4 text-indigo-500" />,
      action: () => { onOpenIacExport?.(); onClose(); }
    },
    {
      id: 'stride-threat-model',
      title: '🛡️ STRIDE Threat Modeling & SOC2/HIPAA Compliance Audit',
      category: 'Enterprise',
      icon: <ShieldAlert className="w-4 h-4 text-rose-500" />,
      action: () => { onOpenThreatModeling?.(); onClose(); }
    },
    {
      id: 'vector-studio',
      title: '📐 Interactive Vector Studio & 300 DPI Offscreen Rasterizer',
      category: 'Enterprise',
      icon: <Maximize2 className="w-4 h-4 text-cyan-500" />,
      action: () => { onOpenVectorStudio?.(); onClose(); }
    },
    {
      id: 'whiteboard-rectifier',
      title: '📷 Whiteboard & Hand-Drawn Sketch Auto-Rectifier',
      category: 'Enterprise',
      icon: <Camera className="w-4 h-4 text-violet-500" />,
      action: () => { onOpenWhiteboardRectifier?.(); onClose(); }
    },
    {
      id: 'architecture-diff',
      title: '🔀 Visual Architecture Diff & Git-Style Drift Audit',
      category: 'Enterprise',
      icon: <GitCompare className="w-4 h-4 text-emerald-500" />,
      action: () => { onOpenDiff?.(); onClose(); }
    },
    {
      id: 'dl-drawio',
      title: 'Download Diagram as .drawio',
      category: 'Actions',
      icon: <Download className="w-4 h-4 text-emerald-600" />,
      shortcut: 'Ctrl+S',
      action: () => { onDownloadDrawio(); onClose(); }
    },
    {
      id: 'dl-svg',
      title: 'Export Diagram as Vector SVG (Clean Vector)',
      category: 'Actions',
      icon: <Layers className="w-4 h-4 text-cyan-500" />,
      action: () => { onDownloadSvg?.(); onClose(); }
    },
    {
      id: 'dl-xml',
      title: 'Download Diagram as .xml',
      category: 'Actions',
      icon: <Download className="w-4 h-4 text-slate-600" />,
      action: () => { onDownloadXml(); onClose(); }
    },
    {
      id: 'open-mermaid',
      title: 'Import Text / Code (Mermaid, PlantUML, Graphviz DOT)',
      category: 'Actions',
      icon: <Code2 className="w-4 h-4 text-cyan-400" />,
      action: () => { onOpenMermaidImport?.(); onClose(); }
    },
    {
      id: 'layout-elk-layered',
      title: 'Precision Layout: ⚡ ELK Layered (Sugiyama Hierarchy)',
      category: 'Layout',
      icon: <Zap className="w-4 h-4 text-cyan-400" />,
      action: () => { onApplyPrecisionLayout?.('layered'); onClose(); }
    },
    {
      id: 'layout-elk-orthogonal',
      title: 'Precision Layout: 🏢 ELK Orthogonal Architecture',
      category: 'Layout',
      icon: <Layers className="w-4 h-4 text-blue-400" />,
      action: () => { onApplyPrecisionLayout?.('orthogonal'); onClose(); }
    },
    {
      id: 'layout-elk-tree',
      title: 'Precision Layout: 🌳 ELK Tree Hierarchy (Compact)',
      category: 'Layout',
      icon: <LayoutGrid className="w-4 h-4 text-emerald-400" />,
      action: () => { onApplyPrecisionLayout?.('mrtree'); onClose(); }
    },
    {
      id: 'layout-academic',
      title: 'Precision Layout: 🎓 Academic Strict 8-Stage (Collision-Free)',
      category: 'Layout',
      icon: <GraduationCap className="w-4 h-4 text-indigo-400" />,
      action: () => { onApplyPrecisionLayout?.('academic'); onClose(); }
    },
    {
      id: 'open-latex-studio',
      title: 'Open Academic LaTeX / TikZ Studio & Citations',
      category: 'Actions',
      icon: <GraduationCap className="w-4 h-4 text-indigo-500" />,
      action: () => { onOpenAcademicTikz?.(); onClose(); }
    },
    {
      id: 'copy-latex',
      title: 'Copy LaTeX (TikZ) Code for Overleaf & Papers',
      category: 'Actions',
      icon: <Copy className="w-4 h-4 text-indigo-500" />,
      action: () => { onCopyLatex?.(); onClose(); }
    },
    {
      id: 'dl-latex',
      title: 'Download LaTeX (.tex) TikZ File',
      category: 'Actions',
      icon: <FileText className="w-4 h-4 text-indigo-600" />,
      action: () => { onDownloadLatex?.(); onClose(); }
    },
    {
      id: 'pal-ieee',
      title: 'Apply Palette: 🎓 IEEE Monochrome Paper',
      category: 'Palettes',
      icon: <Zap className="w-4 h-4 text-slate-700 dark:text-slate-300" />,
      action: () => { onApplyPalette?.('ieee_paper'); onClose(); }
    },
    {
      id: 'pal-acm',
      title: 'Apply Palette: 📄 ACM Cool Slate',
      category: 'Palettes',
      icon: <Zap className="w-4 h-4 text-slate-500" />,
      action: () => { onApplyPalette?.('acm_paper'); onClose(); }
    },
    {
      id: 'pal-nature',
      title: 'Apply Palette: 🔬 Nature Viridis',
      category: 'Palettes',
      icon: <Zap className="w-4 h-4 text-teal-500" />,
      action: () => { onApplyPalette?.('nature_viridis'); onClose(); }
    },
    {
      id: 'open-drawio',
      title: 'Open in Diagrams.net Online Editor',
      category: 'Actions',
      icon: <ExternalLink className="w-4 h-4 text-[#29b5e8]" />,
      action: () => { onOpenExternal(); onClose(); }
    },
    // Template commands
    ...SAMPLE_TEMPLATES.map((tpl) => ({
      id: `tpl-${tpl.id}`,
      title: `Template: ${tpl.title}`,
      category: 'Templates' as const,
      icon: <LayoutGrid className="w-4 h-4 text-indigo-400" />,
      action: () => { onSelectTemplate(tpl); onClose(); }
    }))
  ];

  const filteredCommands = baseCommands.filter((cmd) =>
    cmd.title.toLowerCase().includes(query.toLowerCase()) ||
    cmd.category.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredCommands.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredCommands.length) % Math.max(1, filteredCommands.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredCommands[selectedIndex]) {
        filteredCommands[selectedIndex].action();
      }
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150" onClick={onClose}>
      <div
        className="w-full max-w-xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-[#27272a] rounded-xl shadow-2xl overflow-hidden flex flex-col text-slate-800 dark:text-[#f5f5f7] max-h-[70vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center px-4 py-3 border-b border-slate-200 dark:border-[#27272a] bg-slate-50 dark:bg-[#18181b]">
          <Search className="w-5 h-5 text-slate-400 dark:text-[#a1a1aa] shrink-0 mr-3" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a command, template, or color palette (or use ↑↓ to navigate)..."
            className="w-full bg-transparent text-sm focus:outline-none placeholder-slate-400 dark:placeholder-[#71717a] text-slate-800 dark:text-[#f5f5f7]"
          />
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono rounded bg-slate-200 dark:bg-[#27272a] text-slate-500 dark:text-[#a1a1aa] border border-slate-300 dark:border-[#38383a]">
            ESC
          </kbd>
        </div>

        {/* Command list */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1 bg-white dark:bg-[#121212]">
          {filteredCommands.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400 dark:text-[#71717a]">
              No matching commands or templates found.
            </div>
          ) : (
            filteredCommands.map((cmd, idx) => (
              <button
                key={cmd.id}
                onClick={cmd.action}
                onMouseEnter={() => setSelectedIndex(idx)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs transition text-left ${
                  selectedIndex === idx
                    ? 'bg-[#0071e3]/10 dark:bg-[#1c1c1e] text-[#0071e3] dark:text-[#f5f5f7] font-medium'
                    : 'text-slate-700 dark:text-[#a1a1aa] hover:bg-slate-100 dark:hover:bg-[#18181b]'
                }`}
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div className="shrink-0">{cmd.icon}</div>
                  <span className="truncate">{cmd.title}</span>
                </div>

                <div className="flex items-center space-x-2 shrink-0 ml-2">
                  <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#27272a] text-slate-400 dark:text-[#a1a1aa]">
                    {cmd.category}
                  </span>
                  {cmd.shortcut && (
                    <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200 dark:bg-[#27272a] text-slate-500 dark:text-[#a1a1aa] border border-slate-300 dark:border-[#38383a]">
                      {cmd.shortcut}
                    </kbd>
                  )}
                  <ArrowRight className="w-3.5 h-3.5 opacity-40" />
                </div>
              </button>
            ))
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2 border-t border-slate-200 dark:border-[#27272a] bg-slate-50 dark:bg-[#18181b] flex items-center justify-between text-[11px] text-slate-400 dark:text-[#71717a]">
          <div className="flex items-center space-x-3">
            <span>↑↓ to navigate</span>
            <span>↵ to select</span>
            <span>ESC to close</span>
          </div>
          <div className="flex items-center space-x-1 text-[#0071e3] dark:text-[#0a84ff]">
            <Zap className="w-3 h-3" />
            <span>Draw.io AI Quick Command</span>
          </div>
        </div>
      </div>
    </div>
  );
};
