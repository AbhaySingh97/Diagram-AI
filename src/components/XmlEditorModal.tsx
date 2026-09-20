import React, { useState, useEffect } from 'react';
import { X, Copy, Check, Save, Download, FileCode } from 'lucide-react';
import { downloadXmlFile } from '../services/xmlParser';
import type { PlanType } from '../types';

interface XmlEditorModalProps {
  isOpen: boolean;
  xml: string;
  activePlan?: PlanType;
  onLockTrigger?: (feature: string, requiredPlan: 'BASIC' | 'ENGINEER' | 'PREMIUM') => void;
  onClose: () => void;
  onApplyXml: (newXml: string) => void;
}

export const XmlEditorModal: React.FC<XmlEditorModalProps> = ({
  isOpen,
  xml,
  activePlan = 'TRIAL',
  onLockTrigger,
  onClose,
  onApplyXml,
}) => {
  const [editedXml, setEditedXml] = useState(xml);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setEditedXml(xml);
  }, [xml, isOpen]);

  if (!isOpen) return null;

  const handleCopy = () => {
    if (activePlan === 'TRIAL') {
      onLockTrigger?.('Copy Raw XML Source', 'BASIC');
      return;
    }
    navigator.clipboard.writeText(editedXml);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApply = () => {
    if (activePlan === 'TRIAL') {
      onLockTrigger?.('Manual XML Editing & Apply', 'BASIC');
      return;
    }
    onApplyXml(editedXml);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150 select-none">
      <div className="w-full max-w-4xl h-[85vh] bg-white dark:bg-[#121212] border border-slate-200 dark:border-[#27272a] rounded-xl flex flex-col shadow-2xl overflow-hidden text-slate-800 dark:text-[#f5f5f7]">
        {/* Header */}
        <div className="h-12 px-4 border-b border-slate-200 dark:border-[#27272a] flex items-center justify-between bg-slate-50 dark:bg-[#18181b]">
          <div className="flex items-center space-x-2">
            <FileCode className="w-4 h-4 text-slate-700 dark:text-[#a1a1aa]" />
            <div>
              <h2 className="text-xs font-semibold text-slate-900 dark:text-[#f5f5f7]">XML Inspector</h2>
            </div>
          </div>

          <div className="flex items-center space-x-1.5">
            <button
              onClick={handleCopy}
              className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-normal bg-white dark:bg-[#27272a] hover:bg-slate-100 dark:hover:bg-[#3f3f46] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#38383a] transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-[#a1a1aa]" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              onClick={() => {
                if (activePlan === 'TRIAL') {
                  onLockTrigger?.('Export XML Diagrams', 'BASIC');
                  return;
                }
                downloadXmlFile(editedXml);
              }}
              className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-normal bg-white dark:bg-[#27272a] hover:bg-slate-100 dark:hover:bg-[#3f3f46] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#38383a] transition"
            >
              <Download className="w-3.5 h-3.5 text-slate-600 dark:text-[#a1a1aa]" />
              <span>Download</span>
            </button>

            <button
              onClick={onClose}
              className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-[#f5f5f7] hover:bg-slate-200 dark:hover:bg-[#27272a] transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Code Editor Body */}
        <div className="flex-1 p-3 bg-slate-50/50 dark:bg-black overflow-hidden flex flex-col select-text">
          <textarea
            value={editedXml}
            onChange={(e) => setEditedXml(e.target.value)}
            spellCheck={false}
            className="w-full h-full bg-white dark:bg-[#18181b] text-slate-800 dark:text-[#f5f5f7] font-mono text-xs p-3 rounded border border-slate-200 dark:border-[#27272a] focus:outline-none focus:border-[#0071e3] resize-none leading-relaxed overflow-auto"
          />
        </div>

        {/* Footer */}
        <div className="h-12 px-4 border-t border-slate-200 dark:border-[#27272a] bg-slate-50 dark:bg-[#18181b] flex items-center justify-between">
          <span className="text-[11px] text-slate-500 dark:text-[#a1a1aa] font-mono">
            {editedXml.length.toLocaleString()} characters
          </span>

          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="px-3 py-1 rounded text-xs font-normal text-slate-600 dark:text-[#a1a1aa] hover:text-slate-900 dark:hover:text-[#f5f5f7] hover:bg-slate-200 dark:hover:bg-[#27272a] transition"
            >
              Cancel
            </button>
            <button
              onClick={handleApply}
              className="flex items-center space-x-1 px-3 py-1 rounded text-xs font-medium bg-[#0071e3] hover:bg-[#0077ed] text-white transition"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Apply to Canvas</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
