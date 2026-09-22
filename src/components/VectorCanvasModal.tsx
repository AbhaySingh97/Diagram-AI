import React, { useState, useMemo, useRef } from 'react';
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Download,
  Layers,
  Search,
  Image,
  GraduationCap
} from 'lucide-react';
import { exportDiagramToSvg, downloadSvgFile, exportDiagramTo300DpiPng } from '../services/vectorExporter';

interface VectorCanvasModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentXml: string;
  diagramTitle: string;
  onOpenAcademicTikz?: () => void;
}

export const VectorCanvasModal: React.FC<VectorCanvasModalProps> = ({
  isOpen,
  onClose,
  currentXml,
  diagramTitle,
  onOpenAcademicTikz
}) => {
  const [zoom, setZoom] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isExporting300Dpi, setIsExporting300Dpi] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const svgContent = useMemo(() => {
    if (!currentXml) return '<svg></svg>';
    let svg = exportDiagramToSvg(currentXml, diagramTitle);

    // Apply search query highlighting to SVG nodes
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      svg = svg.replace(/<g class="node-card">([\s\S]*?)<\/g>/g, (_match, inner) => {
        if (inner.toLowerCase().includes(q)) {
          // Add glowing highlight stroke
          return `<g class="node-card" filter="drop-shadow(0 0 8px rgba(6, 182, 212, 0.9))">${inner}</g>`;
        }
        return `<g class="node-card" opacity="0.3">${inner}</g>`;
      });
    }

    return svg;
  }, [currentXml, diagramTitle, searchQuery]);

  if (!isOpen) return null;

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.2, 4));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.2, 0.25));
  const handleResetZoom = () => setZoom(1);

  const handleDownloadSvg = () => {
    downloadSvgFile(svgContent, `${diagramTitle.toLowerCase().replace(/\s+/g, '-') || 'diagram'}.svg`);
  };

  const handleDownload300Dpi = async () => {
    setIsExporting300Dpi(true);
    try {
      await exportDiagramTo300DpiPng(currentXml, diagramTitle);
    } catch (err) {
      console.error('Failed to export 300 DPI PNG:', err);
    } finally {
      setIsExporting300Dpi(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-6xl h-[92vh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Top Control Bar */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-slate-800 bg-slate-950/80 gap-3 select-none">
          <div className="flex items-center gap-3 shrink-0">
            <div className="p-2 bg-gradient-to-tr from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 rounded-xl text-cyan-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-wide">Interactive Vector Studio</h2>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded-full">
                  Sub-Pixel SVG
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate max-w-xs sm:max-w-md">
                {diagramTitle} • Pure vector rendering with instant high-res print export
              </p>
            </div>
          </div>

          {/* Search & Inspector Input */}
          <div className="hidden md:flex items-center relative max-w-xs w-full">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search components..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-colors"
            />
          </div>

          {/* Zoom & Action Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Zoom Controls */}
            <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-xl p-1">
              <button
                onClick={handleZoomOut}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono text-slate-300 px-1.5 select-none min-w-[40px] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                onClick={handleZoomIn}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleResetZoom}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
                title="Reset Zoom (100%)"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Download SVG */}
            <button
              onClick={handleDownloadSvg}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition"
              title="Download standalone Vector SVG"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">SVG</span>
            </button>

            {/* Download 300 DPI PNG */}
            <button
              onClick={handleDownload300Dpi}
              disabled={isExporting300Dpi}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 rounded-xl shadow-lg shadow-cyan-950/40 transition disabled:opacity-50"
              title="Download 300 DPI Publication PNG"
            >
              <Image className="w-3.5 h-3.5" />
              <span>{isExporting300Dpi ? 'Rendering…' : '300 DPI'}</span>
            </button>

            {/* LaTeX TikZ Studio */}
            {onOpenAcademicTikz && (
              <button
                onClick={() => {
                  onClose();
                  onOpenAcademicTikz();
                }}
                className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-300 bg-indigo-950/60 hover:bg-indigo-900/60 border border-indigo-800/80 rounded-xl transition"
                title="Open LaTeX TikZ Studio"
              >
                <GraduationCap className="w-3.5 h-3.5 text-indigo-400" />
                <span>TikZ Studio</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Canvas Body with Smooth Pan/Zoom & SVG Render */}
        <div
          ref={containerRef}
          className="flex-1 bg-slate-950 overflow-auto p-8 flex items-center justify-center relative cursor-grab active:cursor-grabbing select-none"
        >
          <div
            className="transition-transform duration-75 origin-center shadow-2xl rounded-xl overflow-hidden border border-slate-800/80 bg-white"
            style={{ transform: `scale(${zoom})` }}
            dangerouslySetInnerHTML={{ __html: svgContent }}
          />
        </div>

        {/* Footer info bar */}
        <div className="flex items-center justify-between px-6 py-2 border-t border-slate-800 bg-slate-950/80 text-[11px] text-slate-400 select-none">
          <div className="flex items-center gap-3">
            <span>Drag / Scroll to Pan & Zoom</span>
            <span>•</span>
            <span className="text-cyan-400">Lossless Vector Graphics</span>
          </div>
          <div>
            <span>Print DPI: </span>
            <span className="font-semibold text-slate-200">300 DPI (High-Resolution)</span>
          </div>
        </div>
      </div>
    </div>
  );
};
