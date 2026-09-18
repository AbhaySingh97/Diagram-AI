import React, { useState } from 'react';
import { X, LayoutGrid, Cloud, Boxes, KeyRound, Database, FileText, ArrowRight } from 'lucide-react';
import { SAMPLE_TEMPLATES } from '../services/sampleDiagrams';
import type { SampleTemplate } from '../types';

interface TemplateGalleryProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTemplate: (template: SampleTemplate) => void;
}

const getTemplateIcon = (iconName: string) => {
  switch (iconName) {
    case 'Cloud':
      return <Cloud className="w-4 h-4 text-slate-600" />;
    case 'Boxes':
      return <Boxes className="w-4 h-4 text-slate-600" />;
    case 'KeyRound':
      return <KeyRound className="w-4 h-4 text-slate-600" />;
    case 'Database':
      return <Database className="w-4 h-4 text-slate-600" />;
    default:
      return <FileText className="w-4 h-4 text-slate-600" />;
  }
};

export const TemplateGallery: React.FC<TemplateGalleryProps> = ({
  isOpen,
  onClose,
  onSelectTemplate,
}) => {
  const [filter, setFilter] = useState<string>('all');

  if (!isOpen) return null;

  const categories = [
    { id: 'all', label: 'All Templates' },
    { id: 'architecture', label: 'Architecture' },
    { id: 'flowchart', label: 'Flowcharts' },
    { id: 'erd', label: 'Database / ERD' },
  ];

  const filtered = filter === 'all'
    ? SAMPLE_TEMPLATES
    : SAMPLE_TEMPLATES.filter((t) => t.category === filter);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 select-none animate-in fade-in duration-150">
      <div className="w-full max-w-3xl max-h-[85vh] bg-white dark:bg-[#121212] border border-slate-200 dark:border-[#27272a] rounded-xl flex flex-col shadow-2xl overflow-hidden text-slate-800 dark:text-[#f5f5f7]">
        {/* Header */}
        <div className="h-12 px-4 border-b border-slate-200 dark:border-[#27272a] flex items-center justify-between bg-slate-50 dark:bg-[#18181b]">
          <div className="flex items-center space-x-2">
            <LayoutGrid className="w-4 h-4 text-slate-700 dark:text-[#a1a1aa]" />
            <div>
              <h2 className="text-xs font-semibold text-slate-900 dark:text-[#f5f5f7]">Diagram Templates</h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-[#f5f5f7] hover:bg-slate-200 dark:hover:bg-[#27272a] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Pills */}
        <div className="px-4 py-2 border-b border-slate-200 dark:border-[#27272a] bg-white dark:bg-[#121212] flex items-center space-x-1.5">
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setFilter(c.id)}
              className={`px-2.5 py-1 rounded text-xs font-normal transition ${
                filter === c.id
                  ? 'bg-[#0071e3] text-white'
                  : 'bg-slate-100 dark:bg-[#18181b] text-slate-700 dark:text-[#a1a1aa] hover:bg-slate-200 dark:hover:bg-[#27272a] border border-transparent dark:border-[#27272a]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Gallery Cards */}
        <div className="p-4 flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50/50 dark:bg-black">
          {filtered.map((t) => (
            <div
              key={t.id}
              className="p-3.5 rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] hover:border-slate-300 dark:hover:border-[#38383a] transition flex flex-col justify-between shadow-xs"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="w-7 h-7 rounded bg-slate-100 dark:bg-[#27272a] border border-slate-200 dark:border-[#38383a] flex items-center justify-center text-slate-600 dark:text-[#a1a1aa]">
                      {getTemplateIcon(t.iconName)}
                    </div>
                    <h3 className="text-xs font-semibold text-slate-800 dark:text-[#f5f5f7]">
                      {t.title}
                    </h3>
                  </div>
                  <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#27272a] text-slate-500 dark:text-[#a1a1aa] font-mono">
                    {t.category}
                  </span>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-[#a1a1aa] leading-relaxed pl-9">
                  {t.description}
                </p>
              </div>

              <div className="pt-3 mt-2 border-t border-slate-100 dark:border-[#27272a] flex items-center justify-end">
                <button
                  onClick={() => {
                    onSelectTemplate(t);
                    onClose();
                  }}
                  className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-medium bg-[#0071e3] hover:bg-[#0077ed] text-white transition"
                >
                  <span>Load</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
