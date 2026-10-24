import React, { useState, useRef } from 'react';
import {
  X,
  UploadCloud,
  Sparkles,
  Camera,
  Layers,
  ArrowRight,
  Loader2,
  CheckCircle2,
  Cpu,
  Database,
  Cloud,
  Globe,
  Radio,
  Share2
} from 'lucide-react';
import {
  analyzeWhiteboardSketch,
  type WhiteboardAnalysisResult,
  type DetectedShape
} from '../services/whiteboardRectifier';
import type { LLMConfig } from '../types';

interface WhiteboardUploadModalProps {
  onClose: () => void;
  onApplyDiagram: (xml: string, title: string) => void;
  config?: LLMConfig;
}

export const WhiteboardUploadModal: React.FC<WhiteboardUploadModalProps> = ({
  onClose,
  onApplyDiagram,
  config
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [prompt, setPrompt] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<WhiteboardAnalysisResult | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      setFile(selected);
      setPreviewUrl(URL.createObjectURL(selected));
      setResult(null);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const selected = e.dataTransfer.files[0];
      setFile(selected);
      setPreviewUrl(URL.createObjectURL(selected));
      setResult(null);
    }
  };

  const handleRunAnalysis = async () => {
    if (!file) return;
    setIsProcessing(true);
    try {
      const analysis = await analyzeWhiteboardSketch(file, prompt, config);
      setResult(analysis);
    } catch (err) {
      console.error('Whiteboard analysis error:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApply = () => {
    if (result) {
      onApplyDiagram(result.xml, result.title);
      onClose();
    }
  };

  const getCategoryIcon = (cat: DetectedShape['category']) => {
    switch (cat) {
      case 'client':
        return <Globe className="w-4 h-4 text-sky-500" />;
      case 'gateway':
        return <Radio className="w-4 h-4 text-amber-500" />;
      case 'database':
      case 'cache':
        return <Database className="w-4 h-4 text-emerald-500" />;
      case 'cloud':
        return <Cloud className="w-4 h-4 text-slate-500" />;
      case 'compute':
      default:
        return <Cpu className="w-4 h-4 text-indigo-500" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-[#27272a] bg-slate-50/50 dark:bg-[#1c1c20]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center text-violet-600 dark:text-violet-400">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white text-base flex items-center gap-2">
                Physical Whiteboard & Sketch Auto-Rectifier
                <span className="px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase rounded-full bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300">
                  Pillar 5
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Converts hand-drawn whiteboard photos & napkin sketches into orthogonalized Draw.io diagrams
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#27272a] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Upload Area */}
          {!result && (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer transition ${
                previewUrl
                  ? 'border-violet-400 bg-violet-50/30 dark:bg-violet-950/10'
                  : 'border-slate-300 dark:border-zinc-700 hover:border-violet-500 bg-slate-50/50 dark:bg-zinc-900/50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />
              {previewUrl ? (
                <div className="flex flex-col items-center gap-3">
                  <img
                    src={previewUrl}
                    alt="Whiteboard Preview"
                    className="max-h-48 object-contain rounded-lg border border-slate-200 dark:border-zinc-700 shadow-sm"
                  />
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    {file?.name} (Click to change photo)
                  </span>
                </div>
              ) : (
                <>
                  <div className="w-12 h-12 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center text-violet-600 dark:text-violet-400 mb-3">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-medium text-slate-800 dark:text-zinc-200 text-center">
                    Drag and drop a whiteboard photo or sketch here
                  </p>
                  <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1">
                    Supports PNG, JPG, WEBP, or phone snapshots
                  </p>
                </>
              )}
            </div>
          )}

          {/* Optional context prompt */}
          {!result && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                Architecture Context / Clarification (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Microservices eCommerce architecture with Redis cache and Kafka bus"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-slate-800 dark:text-zinc-200 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
          )}

          {/* Rectification Results */}
          {result && (
            <div className="space-y-5">
              <div className="flex items-center justify-between p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div>
                    <h3 className="text-sm font-semibold text-emerald-900 dark:text-emerald-300">
                      Auto-Rectification & Semantic Alignment Completed
                    </h3>
                    <p className="text-xs text-emerald-700 dark:text-emerald-400/80">
                      Identified {result.detectedShapes.length} components, {result.detectedConnections.length} routing edges, and aligned with ELK deterministic layout.
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold px-2.5 py-1 bg-white dark:bg-zinc-800 rounded-lg text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  {Math.round(result.rawConfidenceAvg * 100)}% Confidence
                </span>
              </div>

              {/* Detected Entities Grid */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-3 flex items-center gap-1.5">
                  <Layers className="w-4 h-4" /> Detected Components & Cloud Services
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {result.detectedShapes.map((shape) => (
                    <div
                      key={shape.id}
                      className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/50"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="p-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
                          {getCategoryIcon(shape.category)}
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                            {shape.label}
                          </p>
                          <span className="text-[10px] text-slate-400 capitalize">
                            {shape.category} service
                          </span>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-slate-500">
                        {Math.round(shape.confidence * 100)}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Detected Connections */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-3 flex items-center gap-1.5">
                  <Share2 className="w-4 h-4" /> Aligned Orthogonal Connections
                </h4>
                <div className="p-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/30 dark:bg-zinc-900/30 space-y-1.5 text-xs">
                  {result.detectedConnections.map((conn, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-slate-700 dark:text-zinc-300 font-mono text-[11px]">
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">{conn.from}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">{conn.to}</span>
                      {conn.label && (
                        <span className="text-slate-400 ml-auto text-[10px] italic">[{conn.label}]</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 dark:border-[#27272a] bg-slate-50/50 dark:bg-[#1c1c20]">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#27272a] transition"
          >
            Cancel
          </button>

          {!result ? (
            <button
              onClick={handleRunAnalysis}
              disabled={!file || isProcessing}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-violet-600 hover:bg-violet-700 text-white transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Vectorizing & Aligning…
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Rectify Sketch to Diagram
                </>
              )}
            </button>
          ) : (
            <button
              onClick={handleApply}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition shadow-sm"
            >
              <Sparkles className="w-4 h-4" />
              Open Vector Diagram on Canvas
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
