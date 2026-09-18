import { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { ChatSidebar } from './components/ChatSidebar';
import { DrawioViewer } from './components/DrawioViewer';
import { XmlEditorModal } from './components/XmlEditorModal';
import { ProviderSettingsModal } from './components/ProviderSettingsModal';
import { TemplateGallery } from './components/TemplateGallery';
import type { ChatMessage, LLMConfig, SampleTemplate } from './types';
import { SAMPLE_TEMPLATES } from './services/sampleDiagrams';
import { generateDiagramXml, detectActiveLocalModel } from './services/llmService';
import { repairAndValidateXml } from './services/xmlParser';

const DEFAULT_CONFIG: LLMConfig = {
  provider: 'openrouter',
  baseUrl: 'https://openrouter.ai/api/v1',
  apiKey: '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',
  model: 'openrouter/free',
  temperature: 0.1
};

export function App() {
  const [config, setConfig] = useState<LLMConfig>(() => {
    try {
      const saved = localStorage.getItem('diagramai_config');
      if (saved) {
        const parsed = JSON.parse(saved);
        // If it was the old nemotron model that had token reasoning issues, upgrade to openrouter/free
        if (parsed.model === 'nvidia/nemotron-3.5-lightning:free') {
          parsed.model = 'openrouter/free';
        }
        return parsed;
      }
      return DEFAULT_CONFIG;
    } catch {
      return DEFAULT_CONFIG;
    }
  });

  const initialTemplate = SAMPLE_TEMPLATES[0];
  const [currentXml, setCurrentXml] = useState<string>(initialTemplate.xml);
  const [loadKey, setLoadKey] = useState<number>(1);
  const [diagramTitle, setDiagramTitle] = useState<string>(initialTemplate.title);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      role: 'assistant',
      content: `Loaded **${initialTemplate.title}** as a starter template.\n\nEnter a prompt to modify this diagram (e.g. *"Add a Redis cache between Lambda and DynamoDB"*), or describe a whole new diagram.`,
      timestamp: Date.now(),
      xmlSnippet: initialTemplate.xml
    }
  ]);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  // Auto-detect and auto-assign running local model on app launch
  useEffect(() => {
    let isMounted = true;
    async function autoDetectRunningModelOnLaunch() {
      try {
        const detected = await detectActiveLocalModel();
        if (detected && isMounted) {
          const updatedConfig: LLMConfig = {
            ...config,
            provider: detected.provider,
            baseUrl: detected.baseUrl,
            model: detected.model
          };
          saveConfig(updatedConfig);

          const providerName = detected.provider === 'lmstudio' ? 'LM Studio' : 'Ollama';
          setMessages((prev) => [
            ...prev,
            {
              id: `auto-detected-${Date.now()}`,
              role: 'assistant',
              content: `Connected to local model \`${detected.model}\` on ${providerName}.`,
              timestamp: Date.now()
            }
          ]);
        }
      } catch (err) {
        console.warn('Auto-detection on launch skipped:', err);
      }
    }

    autoDetectRunningModelOnLaunch();

    return () => {
      isMounted = false;
    };
  }, []);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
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
      <div className="flex flex-1 h-[calc(100vh-3rem)] overflow-hidden">
        {/* Left: AI Prompt & Chat Sidebar */}
        <ChatSidebar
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

        {/* Right: Interactive Draw.io Canvas */}
        <div className="flex-1 h-full bg-white relative">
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
        onClose={() => setIsSettingsOpen(false)}
        onSaveConfig={saveConfig}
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
