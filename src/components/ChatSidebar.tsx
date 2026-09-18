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
  Loader2
} from 'lucide-react';
import type { ChatMessage } from '../types';
import { QUICK_PROMPTS } from '../services/promptTemplates';

interface ChatSidebarProps {
  width?: number;
  messages: ChatMessage[];
  isGenerating: boolean;
  hasExistingXml: boolean;
  onSendMessage: (prompt: string) => void;
  onNewChat: () => void;
  onSelectQuickPrompt: (prompt: string) => void;
  onRestoreXml: (xml: string) => void;
  onOpenSettings: () => void;
  onSwitchToDemo: () => void;
}

export const ChatSidebar: React.FC<ChatSidebarProps> = ({
  width = 360,
  messages,
  isGenerating,
  hasExistingXml,
  onSendMessage,
  onNewChat,
  onSelectQuickPrompt,
  onRestoreXml,
  onOpenSettings,
  onSwitchToDemo,
}) => {
  const [input, setInput] = useState('');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [restoredMsgId, setRestoredMsgId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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

  return (
    <div
      style={{ width: `${width}px`, minWidth: `${width}px` }}
      className="flex flex-col h-full bg-[#f8f9fa] dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 select-none text-slate-800 dark:text-slate-100 transition-[background-color,border-color] shrink-0 overflow-hidden"
    >
      {/* Header */}
      <div className="h-12 px-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900">
        <div className="flex items-center space-x-2">
          <MessageSquare className="w-4 h-4 text-slate-600 dark:text-slate-300" />
          <span className="font-semibold text-xs text-slate-800 dark:text-slate-100 tracking-tight">
            Prompt Assistant
          </span>
        </div>

        <button
          onClick={onNewChat}
          className="flex items-center space-x-1 px-2 py-0.5 rounded text-xs font-normal bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition"
          title="Clear chat and start new diagram"
        >
          <Plus className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          <span>New</span>
        </button>
      </div>

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 select-text">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col justify-between py-1">
            <div className="space-y-1.5 my-auto">
              <h3 className="font-medium text-xs text-slate-800 dark:text-slate-100">
                Describe a diagram to generate
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Enter any software architecture, flowchart, database ERD, sequence flow, or pipeline, and Draw.io XML will be created automatically.
              </p>
            </div>

            {/* Quick Prompts List */}
            <div className="space-y-1.5 mt-3">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-0.5">
                Suggested Prompts
              </div>
              <div className="grid grid-cols-1 gap-1">
                {QUICK_PROMPTS.slice(0, 4).map((qp, i) => (
                  <button
                    key={i}
                    onClick={() => onSelectQuickPrompt(qp.prompt)}
                    className="w-full text-left p-2 rounded bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white">
                        {qp.label}
                      </span>
                      <ArrowRight className="w-3 h-3 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition" />
                    </div>
                    <span className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">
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
              className={`flex flex-col space-y-1 ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div className="text-[10px] text-slate-400 px-0.5 font-medium">
                {msg.role === 'user' ? 'You' : 'Draw.io AI'}
              </div>

              <div
                className={`max-w-[95%] rounded-lg p-2.5 text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#29b5e8] text-white rounded-br-none'
                    : msg.status === 'error'
                    ? 'bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-900 dark:text-red-200 rounded-bl-none'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-none'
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
                        className="flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-normal bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition"
                      >
                        <Settings className="w-3 h-3" />
                        <span>Settings</span>
                      </button>

                      <button
                        onClick={onSwitchToDemo}
                        className="flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-normal bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition"
                      >
                        <Zap className="w-3 h-3 text-amber-500" />
                        <span>Switch to Demo Mode</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className="whitespace-pre-wrap">{(() => {
                      let text = msg.content.replace(/```xml[\s\S]*?```/gi, '').trim();
                      text = text.replace(/<mxfile[\s\S]*?<\/mxfile>/gi, '').trim();
                      text = text.replace(/<mxCell[\s\S]*?(<\/mxCell>|\/>)/gi, '').trim();
                      text = text.replace(/<!--[\s\S]*?-->/gi, '').trim();
                      text = text.replace(/<\/?(root|diagram|mxGraphModel)[^>]*>/gi, '').trim();
                      text = text.replace(/\n{3,}/g, '\n\n').trim();
                      return text || 'Diagram generated and updated on canvas.';
                    })()}</p>
                    {msg.xmlSnippet && (
                      <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" /> Ready
                        </span>
                        <button
                          onClick={() => handleRestore(msg.id, msg.xmlSnippet!)}
                          className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-normal transition ${
                            restoredMsgId === msg.id
                              ? 'bg-emerald-600 text-white font-medium'
                              : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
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
                              <History className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                              <span>Load to Canvas</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {/* Clean Generating Indicator */}
        {isGenerating && (
          <div className="flex items-center space-x-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-xs text-slate-700 dark:text-slate-200">
            <Loader2 className="w-4 h-4 text-[#29b5e8] animate-spin shrink-0" />
            <span className="font-normal">Generating diagram...</span>
            <span className="text-[11px] text-slate-400 font-mono">({(elapsedMs / 1000).toFixed(1)}s)</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {hasExistingXml && (
          <div className="mb-1.5 flex items-center justify-between text-[10px] px-0.5 text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
              <Layers className="w-3 h-3 text-slate-500 dark:text-slate-400" /> Iterative Mode
            </span>
            <span className="text-slate-400">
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
                : "Describe diagram (e.g. 'AWS serverless architecture')..."
            }
            className="w-full bg-slate-50 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#29b5e8] resize-none pr-9 transition"
            disabled={isGenerating}
          />
          <button
            type="submit"
            disabled={!input.trim() || isGenerating}
            className={`absolute right-2 bottom-3 p-1 rounded transition ${
              input.trim() && !isGenerating
                ? 'bg-[#29b5e8] hover:bg-[#1ea1d4] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-300 dark:text-slate-600 border border-slate-200 dark:border-slate-700 cursor-not-allowed'
            }`}
            title="Generate diagram (Enter)"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>

        <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400 px-0.5">
          <span>Enter to send</span>
          <span>Shift+Enter for newline</span>
        </div>
      </div>
    </div>
  );
};

