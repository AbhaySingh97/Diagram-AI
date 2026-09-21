import React, { useState } from 'react';
import { X, FileText, Loader2, FileCode, AlertCircle, CheckCircle2 } from 'lucide-react';
import { parseDocument, formatFileSize, DIAGRAM_INTENT_LABELS, type DiagramIntent, type ParsedDocument } from '../services/documentParser';

interface DocumentUploadModalProps {
  file: File;
  onClose: () => void;
  onGenerate: (parsedDoc: ParsedDocument, intent: DiagramIntent) => void;
}

export const DocumentUploadModal: React.FC<DocumentUploadModalProps> = ({ file, onClose, onGenerate }) => {
  const isCodebase = /docker-compose|compose\.ya?ml|prisma|k8s|deployment|service\.ya?ml|dockerfile/i.test(file.name);
  const defaultIntent: DiagramIntent =
    /prisma|\.sql/i.test(file.name) ? 'erd' :
    isCodebase ? 'architecture' : 'flowchart';

  const [intent, setIntent] = useState<DiagramIntent>(defaultIntent);
  const [isParsing, setIsParsing] = useState(false);
  const [parsed, setParsed] = useState<ParsedDocument | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  const handleExtract = async () => {
    setIsParsing(true);
    setParseError(null);
    const result = await parseDocument(file);
    setIsParsing(false);
    if (result.error || !result.text) {
      setParseError(result.error || 'Could not extract text from this file.');
    } else {
      setParsed(result);
      if (result.codebaseResult?.category === 'prisma') setIntent('erd');
      else if (result.codebaseResult?.category === 'docker-compose' || result.codebaseResult?.category === 'kubernetes') setIntent('architecture');
    }
  };

  const handleGenerate = () => {
    if (parsed) {
      onGenerate(parsed, intent);
      onClose();
    }
  };

  const fileExt = file.name.split('.').pop()?.toUpperCase() || (isCodebase ? 'CODE' : 'FILE');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-[#1c1c1e] rounded-2xl w-full max-w-md shadow-2xl border border-slate-100 dark:border-[#2c2c2e]">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-[#2c2c2e]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center">
              <FileText className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <h2 className="font-semibold text-sm text-slate-900 dark:text-white">Convert Document to Diagram</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Extract content and generate a diagram</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#2c2c2e] text-slate-400 transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* File info */}
          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#2c2c2e] border border-slate-200 dark:border-[#3c3c3e]">
            <div className="w-10 h-10 rounded-lg bg-white dark:bg-[#1c1c1e] border border-slate-200 dark:border-[#3c3c3e] flex items-center justify-center text-xs font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
              {fileExt}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-800 dark:text-white truncate">{file.name}</p>
              <p className="text-[11px] text-slate-500">{formatFileSize(file.size)}</p>
            </div>
          </div>

          {/* Diagram type selector */}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              What kind of diagram should we create?
            </label>
            <div className="grid grid-cols-1 gap-1.5">
              {(Object.entries(DIAGRAM_INTENT_LABELS) as [DiagramIntent, string][]).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setIntent(key)}
                  className={`text-left px-3 py-2 rounded-lg text-xs transition border ${
                    intent === key
                      ? 'bg-indigo-50 dark:bg-indigo-900/30 border-indigo-300 dark:border-indigo-600 text-indigo-700 dark:text-indigo-300 font-medium'
                      : 'border-slate-200 dark:border-[#3c3c3e] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-[#4c4c4e] hover:bg-slate-50 dark:hover:bg-[#2c2c2e]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Parse error */}
          {parseError && (
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/40">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <p className="text-xs text-red-600 dark:text-red-400">{parseError}</p>
            </div>
          )}

          {/* Parsed success info */}
          {parsed && !parseError && (
            <div className="space-y-2">
              <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800/40">
                <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-medium text-green-700 dark:text-green-400">
                    {parsed.codebaseResult ? 'Codebase configuration analyzed' : 'Text extracted successfully'}
                  </p>
                  <p className="text-[11px] text-green-600 dark:text-green-500 mt-0.5">
                    {parsed.wordCount.toLocaleString()} words
                    {parsed.pageCount ? ` · ${parsed.pageCount} page${parsed.pageCount !== 1 ? 's' : ''}` : ''}
                    {' '}· Ready to synthesize diagram
                  </p>
                </div>
              </div>

              {parsed.codebaseResult && (
                <div className="p-3 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/50 text-xs">
                  <span className="font-semibold text-indigo-900 dark:text-indigo-300 block mb-1">
                    ⚡ {parsed.codebaseResult.title}
                  </span>
                  <p className="text-slate-600 dark:text-slate-300 text-[11px] leading-relaxed">
                    {parsed.codebaseResult.summary}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2 p-5 pt-0">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium border border-slate-200 dark:border-[#3c3c3e] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-[#2c2c2e] transition"
          >
            Cancel
          </button>

          {!parsed ? (
            <button
              onClick={handleExtract}
              disabled={isParsing}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white transition disabled:opacity-60"
            >
              {isParsing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Extracting…
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4" />
                  Extract Text
                </>
              )}
            </button>
          ) : (
            <button
              onClick={handleGenerate}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-sm"
            >
              <FileCode className="w-4 h-4" />
              Generate Diagram
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
