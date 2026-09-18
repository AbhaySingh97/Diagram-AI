import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Plus,
  AlertCircle,
  CheckCircle,
  ArrowRight,
  History,
  MessageSquare,
  Layers,
  Settings,
  Zap,
  Loader2,
  Paperclip,
  PanelRightClose,
  Sparkles,
  Copy,
  Check
} from 'lucide-react';
import type { ChatMessage, PlanType } from '../types';
import { QUICK_PROMPTS } from '../services/promptTemplates';
import { cleanAssistantChatResponse } from '../services/xmlParser';
import { copyToClipboard } from '../services/shareService';

interface ChatSidebarProps {
  width?: number;
  messages: ChatMessage[];
  isGenerating: boolean;
  hasExistingXml: boolean;
  currentPlan?: PlanType;
  onSendMessage: (prompt: string) => void;
  onNewChat: () => void;
  onSelectQuickPrompt: (prompt: string) => void;
  onRestoreXml: (xml: string) => void;
  onOpenSettings: () => void;
  onSwitchToDemo: () => void;
  onToggleCollapse?: () => void;
  onImportFile?: (file: File) => void;
  onDocumentUpload?: (file: File) => void;
  onLockTrigger?: (featureName: string, requiredPlan: 'BASIC' | 'ENGINEER' | 'PREMIUM') => void;
}

const REFINEMENT_CHIPS = [
  { label: '+ Redis Cache', text: 'Add Redis in-memory cache layer between API and database' },
  { label: '+ Auth & JWT', text: 'Add OAuth2 / JWT Authentication Gateway and identity provider' },
  { label: '+ PostgreSQL DB', text: 'Add PostgreSQL relational database with read replicas' },
  { label: '+ K8s Cluster', text: 'Deploy as Kubernetes container cluster with ingress controller' },
  { label: '+ Decision Diamond', text: 'Add conditional branching decision check diamond' },
  { label: '+ Top-to-Bottom', text: 'Reorganize into a clean top-to-bottom flowchart layout' }
];

export const ChatSidebar: React.FC<ChatSidebarProps> = ({
  width = 380,
  messages,
  isGenerating,
  hasExistingXml,
  currentPlan = 'TRIAL',
  onSendMessage,
  onNewChat,
  onSelectQuickPrompt,
  onRestoreXml,
  onOpenSettings,
  onSwitchToDemo,
  onToggleCollapse,
  onDocumentUpload,
  onLockTrigger,
}) => {
  const [input, setInput] = useState('');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [restoredMsgId, setRestoredMsgId] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCopyMessage = async (msgId: string, content: string) => {
    const ok = await copyToClipboard(content);
    if (ok) {
      setCopiedMsgId(msgId);
      setTimeout(() => setCopiedMsgId(null), 2000);
    }
  };

  const handleChipClick = (chipText: string) => {
    if (hasExistingXml) {
      setInput(chipText);
      textareaRef.current?.focus();
    } else {
      setInput((prev) => (prev ? `${prev}, and ${chipText.toLowerCase()}` : chipText));
      textareaRef.current?.focus();
    }
  };

  const handleRestore = (msgId: string, xml: string) => {
    setRestoredMsgId(msgId);
    onRestoreXml(xml);
    setTimeout(() => {
      setRestoredMsgId(null);
    }, 2000);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isGenerating, elapsedMs]);

  // Live timer for elapsed time
  useEffect(() => {
    let interval: any;
    if (isGenerating) {
      setElapsedMs(0);
      const start = Date.now();
      interval = setInterval(() => {
        setElapsedMs(Date.now() - start);
      }, 100);
    } else {
      setElapsedMs(0);
    }
    return () => clearInterval(interval);
  }, [isGenerating]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim() || isGenerating) return;
    onSendMessage(input.trim());
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processAttachedFile(file);
    e.target.value = '';
  };

  const processAttachedFile = (file: File) => {
    const name = file.name.toLowerCase();
    const isDoc = name.endsWith('.pdf') || name.endsWith('.docx') || name.endsWith('.md') || name.endsWith('.markdown') || name.endsWith('.txt');

    if (isDoc) {
      if (currentPlan !== 'PREMIUM') {
        onLockTrigger?.('Document AI Upload (PDF, Word, Docs)', 'PREMIUM');
        return;
      }
      if (onDocumentUpload) {
        onDocumentUpload(file);
      }
      return;
    }

    if (currentPlan === 'TRIAL') {
      onLockTrigger?.('Import Diagrams & Schemas', 'BASIC');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (!content) return;

      if (file.name.endsWith('.drawio') || file.name.endsWith('.xml')) {
        if (content.includes('<mxGraphModel') || content.includes('<mxfile') || content.includes('<root>')) {
          onRestoreXml(content);
          return;
        }
      }

      if (file.name.endsWith('.sql') || /CREATE\s+TABLE/i.test(content)) {
        setInput(`Convert this SQL schema into a database ERD diagram:\n\n${content}`);
      } else {
        setInput(`Generate diagram from this spec/schema:\n\n${content.slice(0, 3000)}`);
      }
      textareaRef.current?.focus();
    };
    reader.readAsText(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(true);
  };

  const handleDragLeave = () => {
    setIsDraggingFile(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processAttachedFile(file);
    }
  };

  // Generation step calculation based on elapsed time
  const getGenerationStepInfo = () => {
    const sec = elapsedMs / 1000;
    if (sec < 2.0) {
      return { step: 1, label: 'Analyzing architecture requirements...' };
    } else if (sec < 5.0) {
      return { step: 2, label: 'Structuring nodes, layers & directional flow...' };
    } else if (sec < 9.0) {
      return { step: 3, label: 'Compiling Draw.io XML coordinates & connectors...' };
    } else {
      return { step: 4, label: 'Validating layout & rendering on canvas...' };
    }
  };

  return (
    <div
      style={{ width: `${width}px`, minWidth: `${width}px` }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex flex-col h-full bg-[#f8f9fa] dark:bg-black border-l border-slate-200 dark:border-[#27272a] select-none text-slate-800 dark:text-[#f5f5f7] transition-[background-color,border-color] shrink-0 overflow-hidden ${
        isDraggingFile ? 'ring-2 ring-[#0071e3] ring-inset bg-blue-50/20 dark:bg-blue-950/20' : ''
      }`}
    >
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".drawio,.xml,.sql,.json,.txt,.pdf,.docx,.md,.markdown"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Header */}
      <div className="h-12 px-3.5 border-b border-slate-200 dark:border-[#27272a] flex items-center justify-between bg-white dark:bg-[#121212] shrink-0">
        <div className="flex items-center space-x-2">
          <MessageSquare className="w-4 h-4 text-[#29b5e8]" />
          <span className="font-semibold text-xs text-slate-800 dark:text-[#f5f5f7] tracking-tight">
            Prompt Assistant
          </span>
        </div>

        <div className="flex items-center space-x-1">
          <button
            onClick={onNewChat}
            className="flex items-center space-x-1 px-2 py-0.5 rounded text-xs font-normal bg-white dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#27272a] transition"
            title="Clear chat and start new diagram"
          >
            <Plus className="w-3.5 h-3.5 text-slate-500 dark:text-[#a1a1aa]" />
            <span>New</span>
          </button>

          {onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-400 hover:text-slate-600 dark:hover:text-[#f5f5f7] transition"
              title="Collapse sidebar (Ctrl+B)"
            >
              <PanelRightClose className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 select-text bg-[#f8f9fa] dark:bg-black">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col justify-between py-1">
            <div className="space-y-1.5 my-auto">
              <div className="flex items-center space-x-1.5 text-xs font-medium text-slate-800 dark:text-[#f5f5f7]">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Describe a diagram to generate</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-[#a1a1aa] leading-relaxed">
                Enter any software architecture, flowchart, database ERD, sequence flow, or pipeline, and Draw.io XML will be created automatically.
              </p>
            </div>

            {/* Quick Prompts List */}
            <div className="space-y-1.5 mt-3">
              <div className="text-[11px] font-medium text-slate-500 dark:text-[#a1a1aa] px-0.5">
                Suggested Prompts
              </div>
              <div className="grid grid-cols-1 gap-1">
                {QUICK_PROMPTS.slice(0, 4).map((qp, i) => (
                  <button
                    key={i}
                    onClick={() => onSelectQuickPrompt(qp.prompt)}
                    className="w-full text-left p-2 rounded bg-white dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-[#27272a] border border-slate-200 dark:border-[#27272a] transition group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-700 dark:text-[#f5f5f7] group-hover:text-slate-900 dark:group-hover:text-white">
                        {qp.label}
                      </span>
                      <ArrowRight className="w-3 h-3 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-[#a1a1aa] transition" />
                    </div>
                    <span className="text-[10px] text-slate-400 dark:text-[#71717a] line-clamp-1 mt-0.5">
                      {qp.prompt}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col space-y-1 group ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div className="text-[10px] text-slate-400 dark:text-[#71717a] px-0.5 font-medium">
                {msg.role === 'user' ? 'You' : 'Draw.io AI'}
              </div>

              <div
                className={`max-w-[95%] rounded-lg p-2.5 text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#0071e3] text-white rounded-br-none'
                    : msg.status === 'error'
                    ? 'bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-900 dark:text-red-200 rounded-bl-none'
                    : 'bg-white dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] text-slate-800 dark:text-[#f5f5f7] rounded-bl-none shadow-xs'
                }`}
              >
                {msg.status === 'error' ? (
                  <div className="space-y-2">
                    <div className="flex items-center space-x-1.5 font-medium text-red-600 dark:text-red-400 text-xs">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>Provider Error</span>
                    </div>
                    <p className="text-[11px] text-red-700 dark:text-red-300 leading-relaxed">
                      {msg.errorMessage || 'Could not reach AI provider.'}
                    </p>

                    <div className="pt-1.5 border-t border-red-200 dark:border-red-800 flex flex-wrap gap-1">
                      <button
                        onClick={onOpenSettings}
                        className="flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-normal bg-white dark:bg-[#27272a] hover:bg-slate-100 dark:hover:bg-[#3f3f46] text-slate-700 dark:text-[#f5f5f7] border border-slate-300 dark:border-[#3f3f46] transition"
                      >
                        <Settings className="w-3 h-3" />
                        <span>Settings</span>
                      </button>

                      <button
                        onClick={onSwitchToDemo}
                        className="flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-normal bg-white dark:bg-[#27272a] hover:bg-slate-100 dark:hover:bg-[#3f3f46] text-slate-700 dark:text-[#f5f5f7] border border-slate-300 dark:border-[#3f3f46] transition"
                      >
                        <Zap className="w-3 h-3 text-amber-500" />
                        <span>Switch to Demo Mode</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className="whitespace-pre-wrap leading-relaxed">
                      {msg.role === 'user' ? msg.content : cleanAssistantChatResponse(msg.content)}
                    </p>
                    {msg.xmlSnippet && (
                      <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-[#27272a] flex items-center justify-between gap-2">
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" /> Ready
                        </span>
                        <button
                          onClick={() => handleRestore(msg.id, msg.xmlSnippet!)}
                          className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-normal transition ${
                            restoredMsgId === msg.id
                              ? 'bg-emerald-600 text-white font-medium'
                              : 'bg-slate-100 dark:bg-[#27272a] hover:bg-slate-200 dark:hover:bg-[#3f3f46] text-slate-700 dark:text-[#f5f5f7] border border-slate-200 dark:border-[#3f3f46]'
                          }`}
                          title="Load this diagram directly onto the Draw.io canvas"
                        >
                          {restoredMsgId === msg.id ? (
                            <>
                              <CheckCircle className="w-3 h-3 text-white" />
                              <span>Loaded!</span>
                            </>
                          ) : (
                            <>
                              <History className="w-3 h-3 text-slate-500 dark:text-[#a1a1aa]" />
                              <span>Load to Canvas</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              {/* Copy button — shown for assistant messages only */}
              {msg.role === 'assistant' && msg.status !== 'error' && (
                <button
                  onClick={() => handleCopyMessage(msg.id, cleanAssistantChatResponse(msg.content))}
                  className="self-start opacity-0 group-hover:opacity-100 focus:opacity-100 transition p-1 rounded hover:bg-slate-100 dark:hover:bg-[#27272a] text-slate-400 hover:text-slate-600 dark:hover:text-[#a1a1aa]"
                  title="Copy message"
                >
                  {copiedMsgId === msg.id ? (
                    <Check className="w-3 h-3 text-emerald-500" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              )}
            </div>
          ))
        )}

        {/* Live Generation Progress Card */}
        {isGenerating && (
          <div className="p-3.5 rounded-xl bg-white dark:bg-[#18181b] border border-blue-200 dark:border-blue-900/60 shadow-md space-y-2.5 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Loader2 className="w-4 h-4 text-[#0071e3] animate-spin" />
                <span className="text-xs font-semibold text-slate-800 dark:text-[#f5f5f7]">
                  Building Architecture...
                </span>
              </div>
              <span className="text-[10px] font-mono font-medium px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-[#0071e3] dark:text-[#29b5e8]">
                {(elapsedMs / 1000).toFixed(1)}s
              </span>
            </div>

            {/* Visual Step Progress Bar */}
            <div className="w-full bg-slate-100 dark:bg-[#27272a] h-1.5 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-indigo-600 transition-all duration-300 ease-out"
                style={{
                  width: `${Math.min(95, Math.max(15, (getGenerationStepInfo().step / 4) * 100))}%`
                }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#a1a1aa]">
              <span className="font-medium text-[#0071e3] dark:text-[#29b5e8]">
                {getGenerationStepInfo().label}
              </span>
              <span className="text-[10px] font-mono">Step {getGenerationStepInfo().step} of 4</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input & Quick Chips Area */}
      <div className="p-3 border-t border-slate-200 dark:border-[#27272a] bg-white dark:bg-[#121212] shrink-0">
        {/* Quick Refinement Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
          {REFINEMENT_CHIPS.map((chip, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleChipClick(chip.text)}
              className="text-[10px] px-2 py-1 rounded-full whitespace-nowrap bg-slate-100 dark:bg-[#1c1c1e] hover:bg-slate-200 dark:hover:bg-[#27272a] text-slate-600 dark:text-[#a1a1aa] hover:text-slate-900 dark:hover:text-[#f5f5f7] transition shrink-0"
            >
              {chip.label}
            </button>
          ))}
        </div>

        {hasExistingXml && (
          <div className="mb-1.5 flex items-center justify-between text-[10px] px-0.5 text-slate-500 dark:text-[#a1a1aa]">
            <span className="flex items-center gap-1 text-slate-600 dark:text-[#a1a1aa]">
              <Layers className="w-3 h-3 text-slate-500 dark:text-[#a1a1aa]" /> Iterative Mode
            </span>
            <span className="text-slate-400 dark:text-[#71717a]">
              Modifies current diagram
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="relative">
          <textarea
            ref={textareaRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              hasExistingXml
                ? "Describe changes (e.g. 'Add Redis cache', 'Color db orange')..."
                : "Describe diagram or drop a .sql / .drawio file..."
            }
            className="w-full bg-slate-50 dark:bg-[#18181b] hover:bg-white dark:hover:bg-[#1c1c1e] focus:bg-white dark:focus:bg-[#1c1c1e] border border-slate-300 dark:border-[#27272a] rounded-lg pl-2.5 pr-14 py-2 text-xs text-slate-900 dark:text-[#f5f5f7] placeholder-slate-400 dark:placeholder-[#71717a] focus:outline-none focus:border-[#0071e3] dark:focus:border-[#0071e3] resize-none transition"
            disabled={isGenerating}
          />

          {/* Action Tools (Attach file, Send) */}
          <div className="absolute right-1.5 bottom-2.5 flex items-center space-x-1">
            {/* File Attach Button */}
            <button
              type="button"
              onClick={() => {
                if (currentPlan === 'TRIAL') {
                  onLockTrigger?.('Document & File Attachment (PDF, Word, Schema)', 'PREMIUM');
                  return;
                }
                fileInputRef.current?.click();
              }}
              className={`p-1 rounded transition ${
                currentPlan === 'TRIAL'
                  ? 'text-amber-500 hover:bg-amber-100/50 dark:hover:bg-amber-950/40'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-[#f5f5f7] hover:bg-slate-200/50 dark:hover:bg-[#27272a]'
              }`}
              title={
                currentPlan === 'TRIAL'
                  ? 'Attach Document / File requires Premium (Locked)'
                  : 'Attach .drawio, .xml, .sql, or document'
              }
            >
              <Paperclip className="w-3.5 h-3.5" />
            </button>

            {/* Send Button */}
            <button
              type="submit"
              disabled={!input.trim() || isGenerating}
              className={`p-1 rounded transition ${
                input.trim() && !isGenerating
                  ? 'bg-[#0071e3] hover:bg-[#0077ed] text-white'
                  : 'bg-slate-100 dark:bg-[#18181b] text-slate-300 dark:text-[#3f3f46] border border-slate-200 dark:border-[#27272a] cursor-not-allowed'
              }`}
              title="Generate diagram (Enter)"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
