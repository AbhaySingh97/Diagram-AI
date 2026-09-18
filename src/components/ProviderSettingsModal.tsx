import React, { useState, useEffect } from 'react';
import {
  X,
  Settings,
  Server,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Palette,
  Sun,
  Moon,
  Monitor,
  Type,
  Download
} from 'lucide-react';
import type { LLMConfig, LLMProvider, UserPreferences, AppTheme, FontSizeSetting, AppUpdateInfo } from '../types';
import { testLLMConnection, detectActiveLocalModel, fetchAvailableModels } from '../services/llmService';
import { checkForAppUpdate, triggerDirectDownload, CURRENT_APP_VERSION } from '../services/updateService';

interface ProviderSettingsModalProps {
  isOpen: boolean;
  config: LLMConfig;
  preferences: UserPreferences;
  onClose: () => void;
  onSaveConfig: (newConfig: LLMConfig) => void;
  onSavePreferences: (newPrefs: UserPreferences) => void;
}

const PROVIDER_PRESETS: Record<
  LLMProvider,
  { name: string; defaultUrl: string; defaultModel: string; requiresKey: boolean; description: string }
> = {
  openrouter: {
    name: 'OpenRouter (100% Free Models)',
    defaultUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'qwen/qwen-2.5-coder-32b-instruct:free',
    requiresKey: true,
    description: 'Access top free cloud models with zero cost (Qwen 2.5 Coder, Llama 3.3, DeepSeek, Gemini 2.0).'
  },
  lmstudio: {
    name: 'LM Studio (Local)',
    defaultUrl: 'http://localhost:1234/v1',
    defaultModel: 'gpt-oss-20b',
    requiresKey: false,
    description: 'Runs completely local on your Ryzen CPU with low RAM overhead.'
  },
  ollama: {
    name: 'Ollama (Local)',
    defaultUrl: 'http://localhost:11434/v1',
    defaultModel: 'qwen2.5-coder:7b',
    requiresKey: false,
    description: 'Runs models via Ollama local service.'
  },
  mock: {
    name: 'Demo Mode (Offline)',
    defaultUrl: '',
    defaultModel: 'offline-simulator',
    requiresKey: false,
    description: 'Instant zero-configuration demo. No AI server or keys required.'
  },
  gemini: {
    name: 'Google Gemini (Recommended)',
    defaultUrl: 'https://generativelanguage.googleapis.com',
    defaultModel: 'gemini-2.5-flash',
    requiresKey: true,
    description: 'Fast Google Gemini 2.5 cloud model with generous free tier and highest reliability.'
  },
  openai: {
    name: 'OpenAI (GPT-4o / Mini)',
    defaultUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    requiresKey: true,
    description: 'OpenAI Cloud models (GPT-4o, GPT-4o-mini, o3-mini).'
  },
  groq: {
    name: 'Groq (Ultra-Fast)',
    defaultUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    requiresKey: true,
    description: 'Ultra-low latency LPU cloud inference.'
  },
  anthropic: {
    name: 'Anthropic Claude',
    defaultUrl: 'https://api.anthropic.com',
    defaultModel: 'claude-3-5-sonnet-20241022',
    requiresKey: true,
    description: 'Anthropic Claude 3.5 Sonnet / Haiku.'
  }
};

const GEMINI_SUGGESTIONS = [
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash (Recommended • Latest & Ultra-Fast)' },
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro (Deep Architectural Reasoning)' },
  { id: 'gemini-2.0-flash-exp', name: 'Gemini 2.0 Flash Exp' }
];

const OPENROUTER_SUGGESTIONS = [
  { id: 'qwen/qwen-2.5-coder-32b-instruct:free', name: 'Qwen 2.5 Coder 32B (Free • Recommended for XML)' },
  { id: 'meta-llama/llama-3.3-70b-instruct:free', name: 'Llama 3.3 70B (Free • Fast)' },
  { id: 'google/gemini-2.0-flash-exp:free', name: 'Gemini 2.0 Flash (Free)' },
  { id: 'google/gemini-2.0-flash-thinking-exp:free', name: 'Gemini 2.0 Flash Thinking (Free)' },
  { id: 'deepseek/deepseek-chat:free', name: 'DeepSeek Chat (Free)' },
  { id: 'deepseek/deepseek-r1:free', name: 'DeepSeek R1 Reasoner (Free)' },
  { id: 'mistralai/mistral-small-3.1-24b-instruct:free', name: 'Mistral Small 24B (Free)' },
  { id: 'meta-llama/llama-3.1-8b-instruct:free', name: 'Llama 3.1 8B (Free • Ultra-Fast)' }
];

export const ProviderSettingsModal: React.FC<ProviderSettingsModalProps> = ({
  isOpen,
  config,
  preferences,
  onClose,
  onSaveConfig,
  onSavePreferences,
}) => {
  const [activeTab, setActiveTab] = useState<'ai' | 'appearance'>('ai');
  const [form, setForm] = useState<LLMConfig>({ ...config });
  const [prefsForm, setPrefsForm] = useState<UserPreferences>({ ...preferences });
  const [testing, setTesting] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [detectedModels, setDetectedModels] = useState<string[]>([]);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateStatusText, setUpdateStatusText] = useState<string | null>(null);

  useEffect(() => {
    setForm({ ...config });
    setPrefsForm({ ...preferences });
    setTestResult(null);
    if (isOpen && (config.provider === 'lmstudio' || config.provider === 'ollama')) {
      loadDiscoveredModels(config.baseUrl);
    }
    if (isOpen) {
      handleCheckUpdates();
    }
  }, [isOpen, config, preferences]);

  const handleCheckUpdates = async () => {
    setCheckingUpdate(true);
    setUpdateStatusText(null);
    try {
      const info = await checkForAppUpdate(CURRENT_APP_VERSION);
      setUpdateInfo(info);
      if (!info.hasUpdate) {
        setUpdateStatusText(`You are on the latest version (v${CURRENT_APP_VERSION}).`);
      }
    } catch {
      setUpdateStatusText('Could not check GitHub releases.');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const loadDiscoveredModels = async (baseUrl: string) => {
    const list = await fetchAvailableModels(baseUrl);
    if (list.length > 0) {
      setDetectedModels(list);
    }
  };

  if (!isOpen) return null;

  const handleProviderChange = (p: LLMProvider) => {
    const preset = PROVIDER_PRESETS[p];
    setForm((prev) => ({
      ...prev,
      provider: p,
      baseUrl: preset.defaultUrl,
      model: preset.defaultModel,
    }));
    setTestResult(null);
    if (p === 'lmstudio' || p === 'ollama') {
      loadDiscoveredModels(preset.defaultUrl);
    }
  };

  const handleAutoDetect = async () => {
    setDetecting(true);
    setTestResult(null);
    try {
      const detected = await detectActiveLocalModel();
      if (detected) {
        setForm((prev) => ({
          ...prev,
          provider: detected.provider,
          model: detected.model,
          baseUrl: detected.baseUrl
        }));
        await loadDiscoveredModels(detected.baseUrl);
        setTestResult({
          success: true,
          message: `Auto-detected active model: "${detected.model}" on ${detected.provider.toUpperCase()}`
        });
      } else {
        setTestResult({
          success: false,
          message: 'No running local model found on LM Studio (port 1234) or Ollama (port 11434).'
        });
      }
    } catch {
      setTestResult({
        success: false,
        message: 'Auto-detection failed. Please check that LM Studio or Ollama is started.'
      });
    } finally {
      setDetecting(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const result = await testLLMConnection(form);
    setTestResult(result);
    setTesting(false);
  };

  const handleThemeChange = (theme: AppTheme) => {
    const updated = { ...prefsForm, theme };
    setPrefsForm(updated);
    onSavePreferences(updated);
  };

  const handleFontSizeChange = (fontSize: FontSizeSetting) => {
    const updated = { ...prefsForm, fontSize };
    setPrefsForm(updated);
    onSavePreferences(updated);
  };

  const handleSave = () => {
    onSaveConfig(form);
    onSavePreferences(prefsForm);
    onClose();
  };

  const currentPreset = PROVIDER_PRESETS[form.provider];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 select-none">
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg flex flex-col shadow-xl overflow-hidden transition-colors">
        {/* Header */}
        <div className="h-12 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/80">
          <div className="flex items-center space-x-2">
            <Settings className="w-4 h-4 text-slate-700 dark:text-slate-300" />
            <div className="flex items-center space-x-1.5">
              <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">Settings &amp; Preferences</h2>
              <span className="text-[10px] font-mono px-1.5 py-0.2 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded">v1.0.9</span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-950 px-4 pt-1.5 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('ai')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium border-b-2 transition ${
              activeTab === 'ai'
                ? 'border-[#29b5e8] text-[#0284c7] dark:text-[#38bdf8] bg-white dark:bg-slate-900 rounded-t'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Server className="w-3.5 h-3.5" />
            <span>AI Provider &amp; Model</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('appearance')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium border-b-2 transition ${
              activeTab === 'appearance'
                ? 'border-[#29b5e8] text-[#0284c7] dark:text-[#38bdf8] bg-white dark:bg-slate-900 rounded-t'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Appearance &amp; Theme</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {activeTab === 'ai' && (
            <>
              {/* Auto-Detect Banner */}
              <div className="p-3 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-900 dark:text-slate-100">Local Model Auto-Detection</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Scans LM Studio &amp; Ollama for active models</p>
                </div>
                <button
                  type="button"
                  onClick={handleAutoDetect}
                  disabled={detecting}
                  className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-normal bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 transition shrink-0"
                >
                  {detecting ? <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" /> : <RefreshCw className="w-3.5 h-3.5 text-slate-500" />}
                  <span>{detecting ? 'Scanning...' : 'Auto-Detect'}</span>
                </button>
              </div>

              {/* Provider Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <span>Select Provider</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {(Object.keys(PROVIDER_PRESETS) as LLMProvider[]).map((p) => {
                    const isSelected = form.provider === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => handleProviderChange(p)}
                        className={`p-2 rounded text-left border transition flex flex-col justify-between ${
                          isSelected
                            ? 'bg-slate-100 dark:bg-slate-800 border-[#29b5e8] text-slate-900 dark:text-slate-100 font-medium'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-850'
                        }`}
                      >
                        <span className="text-xs">{PROVIDER_PRESETS[p].name}</span>
                        <span className="text-[10px] text-slate-400 mt-0.5">
                          {p === 'mock' ? 'Offline' : p === 'lmstudio' || p === 'ollama' ? 'Local' : 'Cloud'}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {currentPreset.description}
                </p>
              </div>

              {/* Base URL */}
              {form.provider !== 'mock' && form.provider !== 'gemini' && form.provider !== 'anthropic' && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center justify-between">
                    <span>API Base URL</span>
                    <span className="text-[10px] text-slate-400 font-mono">OpenAI-compatible</span>
                  </label>
                  <input
                    type="text"
                    value={form.baseUrl}
                    onChange={(e) => {
                      setForm({ ...form, baseUrl: e.target.value });
                      loadDiscoveredModels(e.target.value);
                    }}
                    placeholder="http://localhost:1234/v1"
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:border-[#29b5e8]"
                  />
                </div>
              )}

              {/* Model Name */}
              {form.provider !== 'mock' && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center justify-between">
                    <span>Model Identifier</span>
                    {detectedModels.length > 0 && (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                        {detectedModels.length} model(s) detected
                      </span>
                    )}
                  </label>

                  {detectedModels.length > 0 ? (
                    <div className="space-y-1">
                      <select
                        value={form.model}
                        onChange={(e) => setForm({ ...form, model: e.target.value })}
                        className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:border-[#29b5e8]"
                      >
                        {detectedModels.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                        {!detectedModels.includes(form.model) && form.model && (
                          <option value={form.model}>{form.model} (custom)</option>
                        )}
                      </select>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        value={form.model}
                        onChange={(e) => setForm({ ...form, model: e.target.value })}
                        placeholder={currentPreset.defaultModel}
                        className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:border-[#29b5e8]"
                      />

                      {form.provider === 'gemini' && (
                        <div className="space-y-1 pt-1">
                          <span className="text-[10px] text-slate-400 font-medium uppercase">Gemini Models:</span>
                          <div className="flex flex-wrap gap-1">
                            {GEMINI_SUGGESTIONS.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => setForm({ ...form, model: item.id })}
                                className={`text-[10px] px-2 py-0.5 rounded border transition ${
                                  form.model === item.id
                                    ? 'bg-slate-200 dark:bg-slate-800 border-[#29b5e8] text-slate-900 dark:text-slate-100 font-medium'
                                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                {item.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {form.provider === 'openrouter' && (
                        <div className="space-y-1 pt-1">
                          <span className="text-[10px] text-slate-400 font-medium uppercase">Popular Free Models:</span>
                          <div className="flex flex-wrap gap-1">
                            {OPENROUTER_SUGGESTIONS.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => setForm({ ...form, model: item.id })}
                                className={`text-[10px] px-2 py-0.5 rounded border transition ${
                                  form.model === item.id
                                    ? 'bg-slate-200 dark:bg-slate-800 border-[#29b5e8] text-slate-900 dark:text-slate-100 font-medium'
                                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                {item.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* API Key */}
              {currentPreset.requiresKey && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center justify-between">
                    <span>API Key</span>
                  </label>
                  <input
                    type="password"
                    value={form.apiKey}
                    onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
                    placeholder={`Enter your ${currentPreset.name} API Key...`}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:border-[#29b5e8]"
                  />
                  <p className="text-[10px] text-slate-400">
                    Key is stored locally in your browser/desktop app session.
                  </p>
                </div>
              )}

              {/* Temperature */}
              <div className="space-y-1 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Temperature</span>
                  <span className="font-mono text-slate-600 dark:text-slate-400">{form.temperature}</span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="1.0"
                  step="0.05"
                  value={form.temperature}
                  onChange={(e) => setForm({ ...form, temperature: parseFloat(e.target.value) })}
                  className="w-full accent-[#29b5e8]"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Precise (0.1)</span>
                  <span>Balanced (0.3)</span>
                  <span>Creative (0.7)</span>
                </div>
              </div>

              {/* Connection Test Result */}
              {testResult && (
                <div
                  className={`p-2.5 rounded text-xs flex items-start space-x-2 ${
                    testResult.success
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                      : 'bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300'
                  }`}
                >
                  {testResult.success ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  )}
                  <span className="leading-tight">{testResult.message}</span>
                </div>
              )}
            </>
          )}

          {activeTab === 'appearance' && (
            <div className="space-y-5">
              {/* Color Theme Selector */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center space-x-1.5">
                  <Sun className="w-3.5 h-3.5 text-slate-500" />
                  <span>Color Theme</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'light', label: 'Light', icon: Sun, desc: 'Classic Draw.io UI' },
                    { id: 'dark', label: 'Dark', icon: Moon, desc: 'Dark Slate UI' },
                    { id: 'system', label: 'System', icon: Monitor, desc: 'Sync with OS' }
                  ].map((t) => {
                    const isSelected = prefsForm.theme === t.id;
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleThemeChange(t.id as AppTheme)}
                        className={`p-3 rounded-lg border text-left transition flex flex-col justify-between ${
                          isSelected
                            ? 'bg-slate-100 dark:bg-slate-800 border-[#29b5e8] text-slate-900 dark:text-slate-100 font-medium ring-1 ring-[#29b5e8]'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-850'
                        }`}
                      >
                        <div className="flex items-center space-x-2 mb-1">
                          <Icon className={`w-4 h-4 ${isSelected ? 'text-[#0284c7] dark:text-[#38bdf8]' : 'text-slate-500'}`} />
                          <span className="text-xs font-medium">{t.label}</span>
                        </div>
                        <span className="text-[10px] text-slate-400">{t.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* UI Font Size / Scaling */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center space-x-1.5">
                  <Type className="w-3.5 h-3.5 text-slate-500" />
                  <span>UI Font Size &amp; Scaling</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'small', label: 'Compact', sample: '12px', desc: 'Maximum screen space' },
                    { id: 'medium', label: 'Standard', sample: '14px', desc: 'Default readability' },
                    { id: 'large', label: 'Comfortable', sample: '16px', desc: 'Larger text & controls' }
                  ].map((f) => {
                    const isSelected = prefsForm.fontSize === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => handleFontSizeChange(f.id as FontSizeSetting)}
                        className={`p-3 rounded-lg border text-left transition flex flex-col justify-between ${
                          isSelected
                            ? 'bg-slate-100 dark:bg-slate-800 border-[#29b5e8] text-slate-900 dark:text-slate-100 font-medium ring-1 ring-[#29b5e8]'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-850'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium">{f.label}</span>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 bg-slate-200 dark:bg-slate-800 px-1 py-0.2 rounded">
                            {f.sample}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400">{f.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* App Version & In-App Update Center */}
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center space-x-2">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">Diagram AI Desktop</p>
                      <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium">v{CURRENT_APP_VERSION}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {updateInfo?.hasUpdate
                        ? `🎉 Update v${updateInfo.latestVersion} is ready to download!`
                        : updateStatusText || 'Automatic updates & 1-click in-app installer'}
                    </p>
                  </div>

                  <div className="flex items-center space-x-1.5">
                    <button
                      type="button"
                      onClick={handleCheckUpdates}
                      disabled={checkingUpdate}
                      className="px-2.5 py-1 rounded bg-white dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 text-[11px] font-medium transition flex items-center space-x-1"
                    >
                      {checkingUpdate ? (
                        <Loader2 className="w-3 h-3 animate-spin text-slate-500" />
                      ) : (
                        <RefreshCw className="w-3 h-3 text-slate-500" />
                      )}
                      <span>{checkingUpdate ? 'Checking...' : 'Check Updates'}</span>
                    </button>

                    {updateInfo?.hasUpdate && updateInfo.downloadUrl && (
                      <button
                        type="button"
                        onClick={() => triggerDirectDownload(updateInfo.downloadUrl!, updateInfo.assetName)}
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-medium transition flex items-center space-x-1 shadow-sm"
                      >
                        <Download className="w-3 h-3" />
                        <span>Download v{updateInfo.latestVersion} (.exe)</span>
                      </button>
                    )}
                  </div>
                </div>

                {updateInfo?.hasUpdate && (
                  <div className="p-2.5 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs space-y-1">
                    <div className="flex items-center justify-between font-semibold text-[11px]">
                      <span>What's new in v{updateInfo.latestVersion}:</span>
                      <button
                        type="button"
                        onClick={() => triggerDirectDownload(updateInfo.downloadUrl!, updateInfo.assetName)}
                        className="underline text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 flex items-center space-x-1"
                      >
                        <span>1-Click Download Installer</span>
                        <Download className="w-3 h-3" />
                      </button>
                    </div>
                    {updateInfo.releaseNotes && (
                      <p className="text-[11px] text-emerald-800 dark:text-emerald-300 whitespace-pre-wrap line-clamp-3">
                        {updateInfo.releaseNotes}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="h-12 px-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex items-center justify-between">
          {activeTab === 'ai' ? (
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-normal bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition"
            >
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" /> : <Server className="w-3.5 h-3.5 text-slate-500" />}
              <span>{testing ? 'Testing...' : 'Test Connection'}</span>
            </button>
          ) : (
            <span className="text-[11px] text-slate-400">Appearance applies instantly</span>
          )}

          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="px-3 py-1 rounded text-xs font-normal text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-800 transition"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="px-3 py-1 rounded text-xs font-medium bg-[#29b5e8] hover:bg-[#1ea1d4] text-white transition"
            >
              Save Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


