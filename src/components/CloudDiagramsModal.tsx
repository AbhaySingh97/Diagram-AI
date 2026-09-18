import React, { useState, useEffect } from 'react';
import {
  X,
  Cloud,
  Search,
  Trash2,
  FolderOpen,
  Download,
  Loader2,
  Calendar,
  Layers,
  Copy
} from 'lucide-react';
import type { CloudDiagram } from '../services/cloudSyncService';
import { fetchUserDiagrams, deleteDiagramFromCloud, duplicateDiagramInCloud } from '../services/cloudSyncService';
import { downloadDrawioFile } from '../services/xmlParser';
import type { PlanType } from '../types';

interface CloudDiagramsModalProps {
  isOpen: boolean;
  userId: string | null;
  activePlan?: PlanType;
  onLockTrigger?: (feature: string, requiredPlan: 'BASIC' | 'ENGINEER' | 'PREMIUM') => void;
  onClose: () => void;
  onLoadDiagram: (xml: string, title: string) => void;
}

export const CloudDiagramsModal: React.FC<CloudDiagramsModalProps> = ({
  isOpen,
  userId,
  activePlan = 'TRIAL',
  onLockTrigger,
  onClose,
  onLoadDiagram
}) => {
  const [diagrams, setDiagrams] = useState<CloudDiagram[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && userId) {
      loadDiagrams();
    }
  }, [isOpen, userId]);

  const loadDiagrams = async () => {
    if (!userId) return;
    setLoading(true);
    const list = await fetchUserDiagrams(userId);
    setDiagrams(list);
    setLoading(false);
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!userId) return;
    if (!confirm('Are you sure you want to delete this diagram from your cloud storage?')) return;

    setDeletingId(id);
    const ok = await deleteDiagramFromCloud(userId, id);
    setDeletingId(null);

    if (ok) {
      setDiagrams((prev) => prev.filter((d) => d.id !== id));
    }
  };

  const handleDuplicate = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!userId) return;
    setDuplicatingId(id);
    const result = await duplicateDiagramInCloud(userId, id);
    setDuplicatingId(null);
    if (result.success) {
      await loadDiagrams(); // refresh list
    }
  };

  const formatTimeAgo = (timestamp: number) => {
    if (!timestamp) return 'Recently';
    const now = Date.now();
    const diffSec = Math.floor((now - timestamp) / 1000);
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return new Date(timestamp).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  if (!isOpen) return null;

  const filtered = diagrams.filter(
    (d) =>
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      (d.prompt && d.prompt.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none animate-in fade-in">
      <div className="bg-white dark:bg-[#121212] border border-slate-200 dark:border-[#27272a] rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
        {/* Header */}
        <div className="h-14 px-5 border-b border-slate-200 dark:border-[#27272a] flex items-center justify-between bg-slate-50/50 dark:bg-[#18181b]/50">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0071e3]/10 text-[#0071e3] flex items-center justify-center">
              <Cloud className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-semibold text-sm text-slate-800 dark:text-[#f5f5f7]">
                My Cloud Diagrams
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-[#a1a1aa]">
                Synchronized with Firebase Cloud Storage
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-400 hover:text-slate-600 dark:hover:text-[#f5f5f7] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Bar */}
        <div className="p-4 border-b border-slate-200 dark:border-[#27272a] bg-white dark:bg-[#121212]">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your cloud diagrams..."
              className="w-full pl-9 pr-4 py-2 bg-slate-100 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] rounded-xl text-xs text-slate-800 dark:text-[#f5f5f7] placeholder-slate-400 focus:outline-none focus:border-[#0071e3] transition"
            />
          </div>
        </div>

        {/* Diagrams List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center space-y-2 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-[#0071e3]" />
              <span className="text-xs">Fetching cloud diagrams...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <Layers className="w-8 h-8 text-slate-300 dark:text-[#3f3f46] mx-auto" />
              <p className="text-xs font-medium text-slate-600 dark:text-[#a1a1aa]">
                {search ? 'No matching diagrams found' : 'No cloud diagrams saved yet'}
              </p>
              <p className="text-[11px] text-slate-400 dark:text-[#71717a]">
                When you generate or edit diagrams while signed in, they will automatically be stored here.
              </p>
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                onClick={() => {
                  onLoadDiagram(item.xml, item.title);
                  onClose();
                }}
                className="group p-3.5 rounded-xl border border-slate-200 dark:border-[#27272a] hover:border-[#0071e3] dark:hover:border-[#0071e3] bg-white dark:bg-[#18181b] hover:bg-slate-50 dark:hover:bg-[#1f1f23] transition cursor-pointer flex items-center justify-between"
              >
                <div className="space-y-1 min-w-0 flex-1 pr-4">
                  <div className="flex items-center space-x-2">
                    <span className="font-semibold text-xs text-slate-800 dark:text-[#f5f5f7] truncate">
                      {item.title}
                    </span>
                    <span className="text-[10px] text-slate-400 dark:text-[#71717a] font-mono shrink-0 flex items-center space-x-1">
                      <Calendar className="w-3 h-3" />
                      <span>{formatTimeAgo(item.updatedAt)}</span>
                    </span>
                  </div>

                  {item.prompt && (
                    <p className="text-[11px] text-slate-500 dark:text-[#a1a1aa] line-clamp-1">
                      {item.prompt}
                    </p>
                  )}
                </div>

                <div className="flex items-center space-x-1.5 opacity-80 group-hover:opacity-100 transition shrink-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onLoadDiagram(item.xml, item.title);
                      onClose();
                    }}
                    className="flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[#0071e3] hover:bg-[#0077ed] text-white transition shadow-xs"
                    title="Load onto canvas"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Open</span>
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (activePlan === 'TRIAL') {
                        onLockTrigger?.('Export .drawio Diagrams', 'BASIC');
                        return;
                      }
                      downloadDrawioFile(item.xml, `${item.title.toLowerCase().replace(/\s+/g, '-')}.drawio`);
                    }}
                    className={`p-1.5 rounded-lg transition ${
                      activePlan === 'TRIAL'
                        ? 'hover:bg-amber-100 dark:hover:bg-amber-950/40 text-amber-500'
                        : 'hover:bg-slate-200 dark:hover:bg-[#27272a] text-slate-500 dark:text-[#a1a1aa]'
                    }`}
                    title={activePlan === 'TRIAL' ? 'Export requires Basic Plan (Locked)' : 'Download .drawio file'}
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={(e) => handleDuplicate(e, item.id)}
                    disabled={duplicatingId === item.id}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-[#27272a] text-slate-500 dark:text-[#a1a1aa] transition"
                    title="Duplicate diagram"
                  >
                    {duplicatingId === item.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <button
                    onClick={(e) => handleDelete(e, item.id)}
                    disabled={deletingId === item.id}
                    className="p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-950/50 text-red-500 transition"
                    title="Delete from cloud"
                  >
                    {deletingId === item.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
