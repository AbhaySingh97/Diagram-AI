import { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { ChatSidebar } from './components/ChatSidebar';
import { DrawioViewer } from './components/DrawioViewer';
import { XmlEditorModal } from './components/XmlEditorModal';
import { ProviderSettingsModal } from './components/ProviderSettingsModal';
import { TemplateGallery } from './components/TemplateGallery';
import type { ChatMessage, LLMConfig, SampleTemplate, UserPreferences } from './types';
import { generateDiagramXml } from './services/llmService';
import { repairAndValidateXml } from './services/xmlParser';

const DEFAULT_CONFIG: LLMConfig = {
  provider: 'openrouter',
  baseUrl: 'https://openrouter.ai/api/v1',
  apiKey: '',        // Users enter their own key via Settings
  model: 'qwen/qwen-2.5-coder-32b-instruct:free',
  temperature: 0.1
};

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'light',
  fontSize: 'medium'
};

export function App() {
  const [config, setConfig] = useState<LLMConfig>(() => {
    try {
      const saved = localStorage.getItem('diagramai_config');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.model === 'nvidia/nemotron-3.5-lightning:free' || parsed.model === 'openrouter/free') {
          parsed.model = 'meta-llama/llama-3.3-70b-instruct:free';
        }
        return parsed;
      }
      return DEFAULT_CONFIG;
    } catch {
      return DEFAULT_CONFIG;
    }
  });

  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    try {
      const saved = localStorage.getItem('diagramai_preferences');
      if (saved) return JSON.parse(saved);
      return DEFAULT_PREFERENCES;
    } catch {
      return DEFAULT_PREFERENCES;
    }
  });

  // Apply Theme & Font Size Scaling dynamically in real-time
  useEffect(() => {
    if (preferences.fontSize === 'small') {
      document.documentElement.style.fontSize = '12px';
    } else if (preferences.fontSize === 'large') {
      document.documentElement.style.fontSize = '16px';
    } else {
      document.documentElement.style.fontSize = '14px';
    }

    const applyTheme = () => {
      const isDark =
        preferences.theme === 'dark' ||
        (preferences.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

      if (isDark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    };

    applyTheme();

    if (preferences.theme === 'system') {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => applyTheme();
      media.addEventListener('change', listener);
      return () => media.removeEventListener('change', listener);
    }
  }, [preferences]);

  // Start with a clean blank canvas on launch
  const [currentXml, setCurrentXml] = useState<string>('');
  const [loadKey, setLoadKey] = useState<number>(1);
  const [diagramTitle, setDiagramTitle] = useState<string>('Untitled Diagram');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      role: 'assistant',
      content: `Welcome to **Draw.io AI**.\n\nEnter any architecture or system prompt below (e.g. *"Design an e-commerce checkout flow"* or *"Microservices architecture for video streaming"*), or pick a starter template from the top bar.`,
      timestamp: Date.now()
    }
  ]);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  // Auto-open Settings on first launch if no API key is saved
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('diagramai_config');
      if (!saved) return true; // first visit — open settings immediately
      const parsed = JSON.parse(saved);
      return !parsed.apiKey; // no key saved yet
    } catch {
      return true;
    }
  });
  // Draggable Chatbot Sidebar Width
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('diagramai_sidebar_width');
      if (saved) {
        const val = parseInt(saved, 10);
        if (!isNaN(val) && val >= 260 && val <= 1200) return val;
      }
      return 380;
    } catch {
      return 380;
    }
  });
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Resize mouse events
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const minWidth = 260;
      const maxWidth = Math.min(1200, Math.floor(window.innerWidth * 0.75));
      const newWidth = Math.max(minWidth, Math.min(maxWidth, e.clientX));
      setSidebarWidth(newWidth);
    };

    const handleMouseUp = () => {
      if (isDragging) {
        setIsDragging(false);
        try {
          localStorage.setItem('diagramai_sidebar_width', sidebarWidth.toString());
        } catch (err) {
          console.error('Failed to save sidebar width', err);
        }
      }
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, sidebarWidth]);

  const handleResetWidth = () => {
    setSidebarWidth(380);
    try {
      localStorage.setItem('diagramai_sidebar_width', '380');
    } catch {}
  };

  const [isXmlEditorOpen, setIsXmlEditorOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);

  const saveConfig = (newConfig: LLMConfig) => {
    setConfig(newConfig);
    try {
      localStorage.setItem('diagramai_config', JSON.stringify(newConfig));
    } catch (e) {
      console.error('Failed to save config to localStorage', e);
    }
  };

  const savePreferences = (newPrefs: UserPreferences) => {
    setPreferences(newPrefs);
    try {
      localStorage.setItem('diagramai_preferences', JSON.stringify(newPrefs));
    } catch (e) {
      console.error('Failed to save preferences to localStorage', e);
    }
  };

  const handleSendMessage = async (prompt: string) => {
    if (!prompt.trim() || isGenerating) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: prompt,
      timestamp: Date.now()
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsGenerating(true);

    const isExplicitModification =
      Boolean(currentXml) &&
      /^(add|insert|attach|append|remove|delete|change|update|modify|color|style|connect|link|reorder|move|replace)\b/i.test(prompt.trim());

    try {
      const response = await generateDiagramXml(
        prompt,
        messages,
        config,
        isExplicitModification ? currentXml : undefined
      );

      if (response.xml) {
        const repaired = repairAndValidateXml(response.xml);
        setCurrentXml(repaired);
        setLoadKey((k) => k + 1);
        if (!isExplicitModification || messages.length <= 1) {
          setDiagramTitle(prompt.slice(0, 32) + (prompt.length > 32 ? '...' : ''));
        }

        const assistantMessage: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: response.textResponse || 'Diagram generated and updated on canvas.',
          timestamp: Date.now(),
          xmlSnippet: repaired,
          status: 'success'
        };
        setMessages((prev) => [...prev, assistantMessage]);
      } else {
        const assistantMessage: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: response.textResponse || 'No valid Draw.io XML block found in output. Try giving a more explicit description.',
          timestamp: Date.now(),
          status: 'error',
          errorMessage: 'No <mxGraphModel> XML found in output'
        };
        setMessages((prev) => [...prev, assistantMessage]);
      }
    } catch (err: any) {
      const errorMessage: ChatMessage = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: `Could not reach AI provider: ${err.message}`,
        timestamp: Date.now(),
        status: 'error',
        errorMessage: err.message || 'Please verify your model connection.'
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRestoreXml = (restoredXml: string) => {
    const repaired = repairAndValidateXml(restoredXml);
    setCurrentXml(repaired);
    setLoadKey((k) => k + 1);
  };

  const handleSelectTemplate = (template: SampleTemplate) => {
    const repaired = repairAndValidateXml(template.xml);
    setCurrentXml(repaired);
    setLoadKey((k) => k + 1);
    setDiagramTitle(template.title);
    setMessages([
      {
        id: `template-${Date.now()}`,
        role: 'assistant',
        content: `Loaded **${template.title}**.\n\nEnter a prompt to customize it or add new components.`,
        timestamp: Date.now(),
        xmlSnippet: repaired
      }
    ]);
  };

  const handleNewDiagram = () => {
    setCurrentXml('');
    setLoadKey((k) => k + 1);
    setDiagramTitle('Untitled Diagram');
    setMessages([]);
  };

  const handleSwitchToDemo = () => {
    const demoConfig: LLMConfig = {
      ...config,
      provider: 'mock'
    };
    saveConfig(demoConfig);
    setMessages((prev) => [
      ...prev,
      {
        id: `demo-${Date.now()}`,
        role: 'assistant',
        content: 'Switched to **Demo / Offline Mode**.',
        timestamp: Date.now()
      }
    ]);
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-slate-50 text-slate-800 overflow-hidden select-none">
      {/* Navbar */}
      <Navbar
        currentXml={currentXml}
        diagramTitle={diagramTitle}
        config={config}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenXmlEditor={() => setIsXmlEditorOpen(true)}
        onOpenTemplates={() => setIsTemplatesOpen(true)}
      />

      {/* Main Workspace (Split View) */}
      <div className="flex flex-1 h-[calc(100vh-3rem)] overflow-hidden relative">
        {/* Left: AI Prompt & Chat Sidebar */}
        <ChatSidebar
          width={sidebarWidth}
          messages={messages}
          isGenerating={isGenerating}
          hasExistingXml={Boolean(currentXml)}
          onSendMessage={handleSendMessage}
          onNewChat={handleNewDiagram}
          onSelectQuickPrompt={handleSendMessage}
          onRestoreXml={handleRestoreXml}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onSwitchToDemo={handleSwitchToDemo}
        />

        {/* Draggable Divider / Resizer */}
        <div
          onMouseDown={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDoubleClick={handleResetWidth}
          className={`w-2 hover:w-2.5 bg-slate-200/80 dark:bg-slate-800 hover:bg-[#29b5e8] dark:hover:bg-[#29b5e8] transition-colors cursor-col-resize select-none flex items-center justify-center relative z-20 shrink-0 group ${
            isDragging ? 'bg-[#29b5e8] dark:bg-[#29b5e8]' : ''
          }`}
          title="Drag to resize chatbot window • Double-click to reset width"
        >
          {/* Subtle drag handle bar dots */}
          <div className="flex flex-col gap-1 items-center justify-center pointer-events-none">
            <div className="w-1 h-1 rounded-full bg-slate-400 dark:bg-slate-500 group-hover:bg-white" />
            <div className="w-1 h-1 rounded-full bg-slate-400 dark:bg-slate-500 group-hover:bg-white" />
            <div className="w-1 h-1 rounded-full bg-slate-400 dark:bg-slate-500 group-hover:bg-white" />
          </div>
        </div>

        {/* Dragging Overlay to prevent iframe mouse interception */}
        {isDragging && (
          <div className="fixed inset-0 z-50 cursor-col-resize select-none" />
        )}

        {/* Right: Interactive Draw.io Canvas */}
        <div className="flex-1 h-full bg-white relative overflow-hidden min-w-0">
          <DrawioViewer
            xml={currentXml}
            loadKey={loadKey}
            onXmlUpdated={(updatedXml) => setCurrentXml(updatedXml)}
          />
        </div>
      </div>

      {/* Modals */}
      <ProviderSettingsModal
        isOpen={isSettingsOpen}
        config={config}
        preferences={preferences}
        onClose={() => setIsSettingsOpen(false)}
        onSaveConfig={saveConfig}
        onSavePreferences={savePreferences}
      />

      <XmlEditorModal
        isOpen={isXmlEditorOpen}
        xml={currentXml}
        onClose={() => setIsXmlEditorOpen(false)}
        onApplyXml={(newXml) => setCurrentXml(newXml)}
      />

      <TemplateGallery
        isOpen={isTemplatesOpen}
        onClose={() => setIsTemplatesOpen(false)}
        onSelectTemplate={handleSelectTemplate}
      />
    </div>
  );
}

export default App;
