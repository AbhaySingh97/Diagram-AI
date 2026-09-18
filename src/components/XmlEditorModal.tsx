import React, { useState, useEffect } from 'react';
import { X, Copy, Check, Save, Download, FileCode } from 'lucide-react';
import { downloadXmlFile } from '../services/xmlParser';

interface XmlEditorModalProps {
  isOpen: boolean;
  xml: string;
  onClose: () => void;
  onApplyXml: (newXml: string) => void;
}

export const XmlEditorModal: React.FC<XmlEditorModalProps> = ({
  isOpen,
  xml,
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
    navigator.clipboard.writeText(editedXml);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApply = () => {
    onApplyXml(editedXml);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-4xl h-[85vh] bg-white border border-slate-200 rounded-lg flex flex-col shadow-xl overflow-hidden">
        {/* Header */}
        <div className="h-12 px-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center space-x-2">
            <FileCode className="w-4 h-4 text-slate-700" />
            <div>
              <h2 className="text-xs font-semibold text-slate-900">XML Inspector</h2>
            </div>
          </div>

          <div className="flex items-center space-x-1.5">
            <button
              onClick={handleCopy}
              className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-normal bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              onClick={() => downloadXmlFile(editedXml)}
              className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-normal bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>Download</span>
            </button>

            <button
              onClick={onClose}
              className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Code Editor Body */}
        <div className="flex-1 p-3 bg-slate-50/50 overflow-hidden flex flex-col">
          <textarea
            value={editedXml}
            onChange={(e) => setEditedXml(e.target.value)}
            spellCheck={false}
            className="w-full h-full bg-white text-slate-800 font-mono text-xs p-3 rounded border border-slate-200 focus:outline-none focus:border-[#29b5e8] resize-none leading-relaxed overflow-auto"
          />
        </div>

        {/* Footer */}
        <div className="h-12 px-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-mono">
            {editedXml.length.toLocaleString()} characters
          </span>

          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="px-3 py-1 rounded text-xs font-normal text-slate-600 hover:text-slate-900 hover:bg-slate-200 transition"
            >
              Cancel
            </button>
            <button
              onClick={handleApply}
              className="flex items-center space-x-1 px-3 py-1 rounded text-xs font-medium bg-[#29b5e8] hover:bg-[#1ea1d4] text-white transition"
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
