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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 select-none">
      <div className="w-full max-w-3xl max-h-[85vh] bg-white border border-slate-200 rounded-lg flex flex-col shadow-xl overflow-hidden">
        {/* Header */}
        <div className="h-12 px-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center space-x-2">
            <LayoutGrid className="w-4 h-4 text-slate-700" />
            <div>
              <h2 className="text-xs font-semibold text-slate-900">Diagram Templates</h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Pills */}
        <div className="px-4 py-2 border-b border-slate-200 bg-white flex items-center space-x-1.5">
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setFilter(c.id)}
              className={`px-2.5 py-1 rounded text-xs font-normal transition ${
                filter === c.id
                  ? 'bg-[#29b5e8] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Gallery Cards */}
        <div className="p-4 flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50/50">
          {filtered.map((t) => (
            <div
              key={t.id}
              className="p-3.5 rounded-lg bg-white border border-slate-200 hover:border-slate-300 transition flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="w-7 h-7 rounded bg-slate-100 border border-slate-200 flex items-center justify-center">
                      {getTemplateIcon(t.iconName)}
                    </div>
                    <h3 className="text-xs font-semibold text-slate-800">
                      {t.title}
                    </h3>
                  </div>
                  <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-mono">
                    {t.category}
                  </span>
                </div>

                <p className="text-[11px] text-slate-500 leading-relaxed pl-9">
                  {t.description}
                </p>
              </div>

              <div className="pt-3 mt-2 border-t border-slate-100 flex items-center justify-end">
                <button
                  onClick={() => {
                    onSelectTemplate(t);
                    onClose();
                  }}
                  className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-medium bg-[#29b5e8] hover:bg-[#1ea1d4] text-white transition"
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
