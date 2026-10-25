import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Plus,
  AlertCircle,
  CheckCircle2,
  History,
  Settings,
  Zap,
  Loader2,
  Paperclip,
  PanelRightClose,
  Copy,
  Check,
  Bot,
  Terminal,
  Key,
  Undo2,
  RotateCcw,
  Layers,
  Cpu
} from 'lucide-react';
import type { ChatMessage, PlanType, LLMConfig, DiagramComplexity } from '../types';
import { cleanAssistantChatResponse } from '../services/xmlParser';
import { copyToClipboard } from '../services/shareService';

interface ChatSidebarProps {
  config?: LLMConfig;
  width?: number;
  messages: ChatMessage[];
  isGenerating: boolean;
  hasExistingXml: boolean;
  currentPlan?: PlanType;
  onSendMessage: (prompt: string, complexity?: DiagramComplexity) => void;
  onReconstructDiagram?: (prompt: string, messageId?: string) => void;
  onNewChat: () => void;
  onSelectQuickPrompt?: (prompt: string) => void;
  onRestoreXml: (xml: string) => void;
  onUndoToMessage?: (messageId: string) => void;
  onOpenSettings: () => void;
  onSwitchToDemo: () => void;
  onToggleCollapse?: () => void;
  onImportFile?: (file: File) => void;
  onDocumentUpload?: (file: File) => void;
  onLockTrigger?: (featureName: string, requiredPlan: 'BASIC' | 'ENGINEER' | 'PREMIUM') => void;
}

function renderInlineMarkdown(str: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*.*?\*\*|`.*?`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(str)) !== null) {
    if (match.index > lastIndex) {
      parts.push(str.substring(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={match.index} className="font-semibold text-zinc-100">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={match.index}
          className="font-mono text-indigo-300 bg-zinc-800/80 border border-zinc-700/50 px-1 py-0.5 rounded text-[11px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < str.length) {
    parts.push(str.substring(lastIndex));
  }

  return parts.length > 0 ? parts : [str];
}

function formatMarkdownContent(text: string): React.ReactNode {
  if (!text) return null;
  const lines = text.split('\n');

  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((line, lineIdx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={lineIdx} className="h-0.5" />;
        }

        // Heading ### or ##
        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={lineIdx} className="font-semibold text-zinc-100 text-[12px] mt-2 mb-1">
              {renderInlineMarkdown(trimmed.replace(/^###\s+/, ''))}
            </h4>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h3 key={lineIdx} className="font-bold text-zinc-100 text-[12.5px] mt-2.5 mb-1 text-indigo-300">
              {renderInlineMarkdown(trimmed.replace(/^##\s+/, ''))}
            </h3>
          );
        }

        // List item - or *
        if (/^[-*]\s+/.test(trimmed)) {
          const content = trimmed.replace(/^[-*]\s+/, '');
          return (
            <div key={lineIdx} className="flex items-start gap-2 ml-1 text-zinc-300 text-xs">
              <span className="text-indigo-400 mt-1 select-none text-[8px]">•</span>
              <span className="flex-1">{renderInlineMarkdown(content)}</span>
            </div>
          );
        }

        // Numbered list item
        if (/^\d+\.\s+/.test(trimmed)) {
          const match = trimmed.match(/^(\d+\.)\s+(.*)$/);
          if (match) {
            return (
              <div key={lineIdx} className="flex items-start gap-1.5 ml-1 text-zinc-300 text-xs">
                <span className="font-mono text-indigo-400 text-[11px] select-none shrink-0">{match[1]}</span>
                <span className="flex-1">{renderInlineMarkdown(match[2])}</span>
              </div>
            );
          }
        }

        // Normal paragraph
        return (
          <p key={lineIdx} className="text-zinc-200 text-xs leading-relaxed">
            {renderInlineMarkdown(trimmed)}
          </p>
        );
      })}
    </div>
  );
}

export const ChatSidebar: React.FC<ChatSidebarProps> = ({
  config,
  width = 380,
  messages,
  isGenerating,
  hasExistingXml,
  currentPlan = 'TRIAL',
  onSendMessage,
  onReconstructDiagram,
  onNewChat,
  onRestoreXml,
  onUndoToMessage,
  onOpenSettings,
  onSwitchToDemo,
  onToggleCollapse,
  onDocumentUpload,
  onLockTrigger,
}) => {
  const [input, setInput] = useState('');
  const [complexity, setComplexity] = useState<DiagramComplexity>(() => {
    try {
      return (localStorage.getItem('diagramai_complexity') as DiagramComplexity) || 'enterprise';
    } catch {
      return 'enterprise';
    }
  });

  const handleComplexityChange = (newComp: DiagramComplexity) => {
    setComplexity(newComp);
    try {
      localStorage.setItem('diagramai_complexity', newComp);
    } catch {}
  };

  const [elapsedMs, setElapsedMs] = useState(0);
  const [restoredMsgId, setRestoredMsgId] = useState<string | null>(null);
  const [undoneMsgId, setUndoneMsgId] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isUserScrolledUpRef = useRef<boolean>(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatMessageTime = (timestamp?: number) => {
    if (!timestamp) return '';
    try {
      const d = new Date(timestamp);
      return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
    } catch {
      return '';
    }
  };

  const handleCopyMessage = async (msgId: string, content: string) => {
    const ok = await copyToClipboard(content);
    if (ok) {
      setCopiedMsgId(msgId);
      setTimeout(() => setCopiedMsgId(null), 2000);
    }
  };

  const handleUndoToPoint = (msg: ChatMessage) => {
    setUndoneMsgId(msg.id);
    setTimeout(() => setUndoneMsgId(null), 2200);

    if (onUndoToMessage) {
      onUndoToMessage(msg.id);
    } else if (msg.xmlSnippet) {
      onRestoreXml(msg.xmlSnippet);
    }
  };

  const handleRestore = (msgId: string, xml: string) => {
    setRestoredMsgId(msgId);
    onRestoreXml(xml);
    setTimeout(() => {
      setRestoredMsgId(null);
    }, 2000);
  };

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    isUserScrolledUpRef.current = distanceToBottom > 80;
  };

  const scrollToBottom = (force = false) => {
    if (force || !isUserScrolledUpRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Only scroll when new messages are added or generation starts/ends — NEVER on timer ticks (elapsedMs)
  useEffect(() => {
    scrollToBottom(false);
  }, [messages.length, isGenerating]);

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
    isUserScrolledUpRef.current = false;
    onSendMessage(input.trim(), complexity);
    setInput('');
    setTimeout(() => scrollToBottom(true), 50);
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
      className={`flex flex-col h-full bg-[#18181b] dark:bg-[#121214] border-l border-zinc-800 dark:border-[#27272a] select-none text-zinc-100 transition-[background-color,border-color] shrink-0 overflow-hidden ${
        isDraggingFile ? 'ring-2 ring-indigo-500 ring-inset bg-indigo-950/20' : ''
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
      <div className="h-12 px-3.5 border-b border-zinc-800 dark:border-[#27272a] flex items-center justify-between bg-[#18181b] dark:bg-[#121214] shrink-0">
        <div className="flex items-center space-x-2">
          <div className="w-6 h-6 rounded-md bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center">
            <Terminal className="w-3.5 h-3.5" />
          </div>
          <span className="font-semibold text-xs text-zinc-100 tracking-tight">
            Diagram AI Assistant
          </span>
          <span className="text-[9.5px] font-mono font-medium px-1.5 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700/60">
            v2.0
          </span>
        </div>

        <div className="flex items-center space-x-1.5">
          <button
            onClick={onNewChat}
            className="flex items-center space-x-1 px-2.5 py-1 rounded-md text-xs font-medium bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 hover:text-white border border-zinc-700/60 transition shadow-xs"
            title="Clear chat and start new diagram"
          >
            <Plus className="w-3.5 h-3.5 text-zinc-400" />
            <span>New</span>
          </button>

          {onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              className="p-1.5 rounded-md hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition"
              title="Collapse sidebar (Ctrl+B)"
            >
              <PanelRightClose className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Messages Stream */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-3.5 space-y-3.5 select-text bg-[#18181b] dark:bg-[#121214]"
      >
        
        {/* Free API Key Connection Notice */}
        {!config?.apiKey && config?.provider !== 'mock' && config?.provider !== 'ollama' && config?.provider !== 'lmstudio' && (
          <div className="p-3.5 rounded-2xl bg-indigo-950/60 border border-indigo-500/40 shadow-lg space-y-2.5 animate-in fade-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-300">
                <Key className="w-4 h-4 text-cyan-400" />
                <span>Connect Your Free API Key</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold">
                100% Free
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Diagram AI connects directly to <strong>Google Gemini</strong>, <strong>Groq</strong>, or <strong>OpenRouter</strong>. Paste your free key in Settings to begin creating architecture diagrams.
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onOpenSettings}
                className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-md shadow-indigo-900/30 cursor-pointer active:scale-95"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Open Settings (Add Key)</span>
              </button>

              <button
                type="button"
                onClick={onSwitchToDemo}
                className="py-2 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs border border-zinc-700/80 transition flex items-center gap-1.5 cursor-pointer"
                title="Try offline demo mode without API key"
              >
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span>Demo</span>
              </button>
            </div>
          </div>
        )}

        {messages.length === 0 ? (
          <div className="h-full flex flex-col justify-center py-6">
            <div className="space-y-3 p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800/80 text-center">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto">
                <Bot className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-semibold text-zinc-100">
                  Architecture Assistant
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed max-w-[280px] mx-auto">
                  Describe any cloud topology, system architecture, flowchart, or ERD to generate diagrams instantly.
                </p>
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg, msgIdx) => {
            const previousUserMsg = messages.slice(0, msgIdx).reverse().find((m) => m.role === 'user');
            const associatedUserPrompt = previousUserMsg ? previousUserMsg.content : '';

            return (
              <div
                key={msg.id}
                className={`flex flex-col space-y-1 group ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div className="text-[10px] text-zinc-400 px-1 font-medium flex items-center gap-1">
                  {msg.role === 'user' ? (
                    <span>You</span>
                  ) : (
                    <div className="flex items-center gap-1 text-zinc-300">
                      <Bot className="w-3 h-3 text-indigo-400" />
                      <span>Diagram AI</span>
                    </div>
                  )}
                </div>

                <div
                  className={`max-w-[95%] rounded-2xl p-3 text-xs leading-relaxed shadow-xs ${
                    msg.role === 'user'
                      ? 'bg-zinc-800 text-zinc-100 border border-zinc-700/60 rounded-tr-xs'
                      : msg.status === 'error'
                      ? 'bg-red-950/40 border border-red-900 text-red-200 rounded-tl-xs'
                      : 'bg-zinc-900/80 dark:bg-[#18181c] border border-zinc-800/80 text-zinc-200 rounded-tl-xs'
                  }`}
                >
                  {msg.status === 'error' ? (
                    <div className="space-y-2">
                      <div className="flex items-center space-x-1.5 font-medium text-red-400 text-xs">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Provider Error</span>
                      </div>
                      <p className="text-xs text-red-300 leading-relaxed">
                        {msg.errorMessage || 'Could not reach AI provider.'}
                      </p>

                      <div className="pt-2 border-t border-red-900/50 flex flex-wrap gap-1.5">
                        {associatedUserPrompt && onReconstructDiagram && (
                          <button
                            onClick={() => onReconstructDiagram(associatedUserPrompt, msg.id)}
                            disabled={isGenerating}
                            className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-medium bg-indigo-900/60 hover:bg-indigo-800 text-indigo-200 border border-indigo-700/60 transition cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3 text-indigo-300" />
                            <span>Retry Reconstruct</span>
                          </button>
                        )}

                        <button
                          onClick={onOpenSettings}
                          className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-normal bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition"
                        >
                          <Settings className="w-3 h-3" />
                          <span>Settings</span>
                        </button>

                        <button
                          onClick={onSwitchToDemo}
                          className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-normal bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition"
                        >
                          <Zap className="w-3 h-3 text-amber-400" />
                          <span>Switch to Demo Mode</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      {msg.role === 'user' ? (
                        <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                      ) : (
                        formatMarkdownContent(cleanAssistantChatResponse(msg.content))
                      )}

                      {msg.xmlSnippet && (
                        <div className="mt-2.5 p-2.5 rounded-xl bg-zinc-950/70 dark:bg-[#101014] border border-zinc-800 flex items-center justify-between gap-2 shadow-xs flex-wrap">
                          <div className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <div className="flex flex-col">
                              <span className="text-[11px] font-semibold text-emerald-400 leading-none">
                                Diagram Ready
                              </span>
                              <span className="text-[9.5px] font-mono text-zinc-500 mt-0.5">
                                Draw.io XML Compiled
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 ml-auto flex-wrap">
                            <button
                              type="button"
                              onClick={() => {
                                onSendMessage(
                                  'Deepen and expand this existing architecture into an enterprise-scale, high-complexity production system. Add Perimeter WAF/CDN, API Gateway with OAuth2, 4+ specialized microservices, Apache Kafka event streaming mesh with DLQs, Redis cluster cache, Database read-replicas with failover, S3 object storage, and Prometheus/Grafana observability. Wire all components with protocol/port-labeled orthogonal arrows.',
                                  'enterprise'
                                );
                              }}
                              disabled={isGenerating}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-950/70 hover:bg-indigo-900 text-indigo-200 border border-indigo-700/60 transition shadow-xs active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                              title="Deepen this architecture with enterprise VPC, subnets, event mesh, caching, and replicas"
                            >
                              <Layers className="w-3 h-3 text-indigo-400" />
                              <span>Deepen Enterprise</span>
                            </button>

                            {associatedUserPrompt && onReconstructDiagram && (
                              <button
                                type="button"
                                onClick={() => onReconstructDiagram(associatedUserPrompt, msg.id)}
                                disabled={isGenerating}
                                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-800/90 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700/80 transition shadow-xs active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                title="Reconstruct diagram from scratch using this prompt"
                              >
                                <RotateCcw className="w-3 h-3 text-indigo-400" />
                                <span>Build Again</span>
                              </button>
                            )}

                            <button
                              onClick={() => handleRestore(msg.id, msg.xmlSnippet!)}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all shadow-sm cursor-pointer ${
                                restoredMsgId === msg.id
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white'
                              }`}
                              title="Load this diagram directly onto the Draw.io canvas"
                            >
                              {restoredMsgId === msg.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-white" />
                                  <span>Loaded!</span>
                                </>
                              ) : (
                                <>
                                  <History className="w-3.5 h-3.5 text-white/80" />
                                  <span>Load to Canvas</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Message Action Bar: Timestamp, Copy Button, Build Again & Undo */}
                {msg.status !== 'error' && (
                  <div
                    className={`flex items-center gap-1.5 px-1 py-0.5 text-[10.5px] select-none ${
                      msg.role === 'user' ? 'self-end justify-end' : 'self-start justify-start'
                    }`}
                  >
                    <span className="font-mono text-zinc-400 dark:text-zinc-500 text-[10px]">
                      {formatMessageTime(msg.timestamp)}
                    </span>

                    {/* Copy Button */}
                    <button
                      type="button"
                      onClick={() => handleCopyMessage(msg.id, msg.role === 'user' ? msg.content : cleanAssistantChatResponse(msg.content))}
                      className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition opacity-80 hover:opacity-100 cursor-pointer"
                      title="Copy message"
                    >
                      {copiedMsgId === msg.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {/* Undo To This Point Button */}
                    <button
                      type="button"
                      onClick={() => handleUndoToPoint(msg)}
                      className={`p-1 rounded transition flex items-center gap-1 opacity-80 hover:opacity-100 cursor-pointer ${
                        undoneMsgId === msg.id
                          ? 'text-emerald-400 bg-emerald-950/50'
                          : 'hover:bg-zinc-800 text-zinc-400 hover:text-indigo-300'
                      }`}
                      title="Undo to this point"
                    >
                      {undoneMsgId === msg.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-[9.5px] font-mono font-medium text-emerald-400">Undone!</span>
                        </>
                      ) : (
                        <Undo2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Live Generation Progress Card */}
        {isGenerating && (
          <div className="p-3.5 rounded-2xl bg-zinc-900/90 dark:bg-[#18181c] border border-indigo-500/30 shadow-lg space-y-2.5 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />
                <span className="text-xs font-semibold text-zinc-100">
                  Synthesizing Architecture...
                </span>
              </div>
              <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded bg-indigo-950/60 text-indigo-300 border border-indigo-800/40">
                {(elapsedMs / 1000).toFixed(1)}s
              </span>
            </div>

            {/* Visual Step Progress Bar */}
            <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-400 transition-all duration-300 ease-out"
                style={{
                  width: `${Math.min(95, Math.max(15, (getGenerationStepInfo().step / 4) * 100))}%`
                }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono">
              <span className="text-indigo-300">
                {getGenerationStepInfo().label}
              </span>
              <span className="text-[10px]">Step {getGenerationStepInfo().step} of 4</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-3 border-t border-zinc-800 dark:border-[#27272a] bg-[#18181b] dark:bg-[#121214] shrink-0">
        {/* Architecture Depth & Complexity Selector */}
        <div className="flex items-center justify-between mb-2 px-1">
          <div className="flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-indigo-400" />
            <span className="text-[10.5px] font-semibold text-zinc-300">Architecture Depth:</span>
          </div>
          <div className="flex items-center p-0.5 rounded-lg bg-zinc-900 border border-zinc-800">
            <button
              type="button"
              onClick={() => handleComplexityChange('enterprise')}
              className={`px-2 py-0.5 rounded text-[10px] font-medium transition cursor-pointer ${
                complexity === 'enterprise'
                  ? 'bg-indigo-600 text-white shadow-xs font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Enterprise Deep: Full 15-25+ components, VPC subnets, Kafka, replicas, observability, protocols & ports"
            >
              🏢 Enterprise
            </button>
            <button
              type="button"
              onClick={() => handleComplexityChange('standard')}
              className={`px-2 py-0.5 rounded text-[10px] font-medium transition cursor-pointer ${
                complexity === 'standard'
                  ? 'bg-indigo-600 text-white shadow-xs font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Standard: 8-14 core components, API gateway, primary DB, cache"
            >
              📐 Standard
            </button>
            <button
              type="button"
              onClick={() => handleComplexityChange('minimal')}
              className={`px-2 py-0.5 rounded text-[10px] font-medium transition cursor-pointer ${
                complexity === 'minimal'
                  ? 'bg-indigo-600 text-white shadow-xs font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Minimal: 4-8 components, high-level conceptual flow"
            >
              ⚡ Minimal
            </button>
          </div>
        </div>

        {/* Floating Input Box */}
        <form
          onSubmit={handleSubmit}
          className="relative bg-zinc-900/90 dark:bg-[#18181c] border border-zinc-700/80 focus-within:border-indigo-500/90 focus-within:ring-2 focus-within:ring-indigo-500/20 rounded-2xl p-2 transition-all shadow-lg"
        >
          <textarea
            ref={textareaRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              hasExistingXml
                ? "Describe changes (e.g. 'Add Redis cache', 'Color db orange')..."
                : "Describe your diagram or drop .sql / .drawio / docs..."
            }
            className="w-full bg-transparent text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none resize-none leading-relaxed px-1"
            disabled={isGenerating}
          />

          {/* Action Tools (Attach file, Send) */}
          <div className="flex items-center justify-between pt-1 border-t border-zinc-800/60 mt-1">
            <div className="flex items-center gap-1.5">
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
                className={`p-1.5 rounded-lg transition ${
                  currentPlan === 'TRIAL'
                    ? 'text-amber-400 hover:bg-amber-950/40'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                }`}
                title={
                  currentPlan === 'TRIAL'
                    ? 'Attach Document / File requires Premium (Locked)'
                    : 'Attach .drawio, .xml, .sql, or document'
                }
              >
                <Paperclip className="w-3.5 h-3.5" />
              </button>

              <span className="text-[10px] font-mono text-zinc-500 hidden sm:inline">
                Architecture Engine
              </span>
            </div>

            {/* Send Button */}
            <button
              type="submit"
              disabled={!input.trim() || isGenerating}
              className={`p-1.5 rounded-xl transition shadow-sm ${
                input.trim() && !isGenerating
                  ? 'bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white'
                  : 'bg-zinc-800 text-zinc-600 cursor-not-allowed border border-zinc-700/50'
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
