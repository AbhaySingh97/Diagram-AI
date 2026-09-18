import React from 'react';
import {
  History,
  X,
  RotateCcw,
  CheckCircle,
  Clock,
  Trash2,
  Layers
} from 'lucide-react';
import type { DiagramHistoryItem } from '../types';

interface HistoryDrawerModalProps {
  isOpen: boolean;
  history: DiagramHistoryItem[];
  currentIndex: number;
  onClose: () => void;
  onRestoreIndex: (index: number) => void;
  onClearHistory: () => void;
}

export const HistoryDrawerModal: React.FC<HistoryDrawerModalProps> = ({
  isOpen,
  history,
  currentIndex,
  onClose,
  onRestoreIndex,
  onClearHistory,
}) => {
  if (!isOpen) return null;

  const formatTime = (timestamp: number) => {
    const diff = Math.floor((Date.now() - timestamp) / 1000);
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const countNodes = (xml: string) => {
    return (xml.match(/vertex="1"/g) || []).length;
  };

  const countEdges = (xml: string) => {
    return (xml.match(/edge="1"/g) || []).length;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-white dark:bg-[#121212] border-l border-slate-200 dark:border-[#27272a] shadow-2xl flex flex-col text-slate-800 dark:text-[#f5f5f7] select-none animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="h-14 px-4 border-b border-slate-200 dark:border-[#27272a] flex items-center justify-between bg-slate-50 dark:bg-[#18181b] shrink-0">
          <div className="flex items-center space-x-2">
            <History className="w-4 h-4 text-[#0071e3]" />
            <h2 className="text-sm font-semibold tracking-tight">
              Diagram Version History
            </h2>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200 dark:bg-[#27272a] text-slate-600 dark:text-[#a1a1aa]">
              {history.length} snapshots
            </span>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-[#f5f5f7] hover:bg-slate-200/60 dark:hover:bg-[#27272a] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* List of Revisions */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-white dark:bg-[#121212]">
          {history.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-2">
              <Clock className="w-8 h-8 text-slate-300 dark:text-[#38383a]" />
              <p className="text-xs font-medium text-slate-600 dark:text-[#a1a1aa]">
                No diagram snapshots yet
              </p>
              <p className="text-[11px] text-slate-400 dark:text-[#71717a]">
                Generate diagrams or load templates to create automatic version restore points.
              </p>
            </div>
          ) : (
            history.map((item, idx) => {
              const isCurrent = idx === currentIndex;
              const nodes = countNodes(item.xml);
              const edges = countEdges(item.xml);

              return (
                <div
                  key={item.id || idx}
                  onClick={() => onRestoreIndex(idx)}
                  className={`p-3 rounded-lg border transition cursor-pointer relative group ${
                    isCurrent
                      ? 'border-[#0071e3] bg-[#0071e3]/5 dark:bg-[#1c1c1e] shadow-xs'
                      : 'border-slate-200 dark:border-[#27272a] hover:border-slate-300 dark:hover:border-[#38383a] bg-white dark:bg-[#18181b] hover:bg-slate-50 dark:hover:bg-[#1c1c1e]'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="min-w-0 pr-2">
                      <div className="flex items-center space-x-1.5">
                        <span className="text-xs font-semibold text-slate-800 dark:text-[#f5f5f7] truncate">
                          {item.title || `Snapshot #${idx + 1}`}
                        </span>
                        {isCurrent && (
                          <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 flex items-center gap-0.5">
                            <CheckCircle className="w-2.5 h-2.5" /> Current
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-500 dark:text-[#a1a1aa] line-clamp-2 mt-1">
                        {item.prompt || 'Generated Diagram Snapshot'}
                      </p>
                    </div>

                    <span className="text-[10px] text-slate-400 dark:text-[#71717a] shrink-0 font-mono">
                      {formatTime(item.timestamp)}
                    </span>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-[#27272a] flex items-center justify-between text-[10px] text-slate-400 dark:text-[#71717a]">
                    <div className="flex items-center space-x-3">
                      <span className="flex items-center gap-1">
                        <Layers className="w-3 h-3 text-slate-400 dark:text-[#71717a]" />
                        {nodes} nodes • {edges} edges
                      </span>
                    </div>

                    {!isCurrent && (
                      <span className="text-[#0071e3] dark:text-[#0a84ff] font-medium flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                        <RotateCcw className="w-3 h-3" /> Restore
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        {history.length > 0 && (
          <div className="p-3 border-t border-slate-200 dark:border-[#27272a] bg-slate-50 dark:bg-[#18181b] flex items-center justify-between">
            <button
              onClick={onClearHistory}
              className="flex items-center space-x-1 px-2.5 py-1 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear History</span>
            </button>

            <span className="text-[10px] text-slate-400 dark:text-[#71717a]">
              Shortcuts: <kbd className="font-mono">Ctrl+Z</kbd> / <kbd className="font-mono">Ctrl+Y</kbd>
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
