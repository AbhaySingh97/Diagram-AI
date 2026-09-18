import React, { useState, useEffect, useMemo } from 'react';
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
  Download,
  Key,
  ExternalLink,
  Search,
  Check,
  Sparkles,
  Cpu,
  Cloud
} from 'lucide-react';
import type { LLMConfig, LLMProvider, UserPreferences, AppTheme, FontSizeSetting, AppUpdateInfo, ModelOption } from '../types';
import { testLLMConnection, detectActiveLocalModel, fetchProviderModels } from '../services/llmService';
import { checkForAppUpdate, triggerDirectDownload, CURRENT_APP_VERSION } from '../services/updateService';
import { getStoredFirebaseConfig, saveFirebaseConfig, type FirebaseConfig, initializeFirebaseServices } from '../services/firebase';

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
  groq: {
    name: 'Groq (Ultra-Fast & Free Tier)',
    defaultUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    requiresKey: true,
    description: 'Ultra-low latency inference with generous free standard tier (Llama 3.3 70B, DeepSeek R1, Qwen).'
  },
  gemini: {
    name: 'Google Gemini (Recommended)',
    defaultUrl: 'https://generativelanguage.googleapis.com',
    defaultModel: 'gemini-2.5-flash',
    requiresKey: true,
    description: 'Generous Free Tier with high intelligence and multi-turn diagram refinement.'
  },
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
  openai: {
    name: 'OpenAI (GPT-4o / Mini)',
    defaultUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    requiresKey: true,
    description: 'OpenAI Cloud models (GPT-4o, GPT-4o-mini, o3-mini).'
  },
  anthropic: {
    name: 'Anthropic Claude',
    defaultUrl: 'https://api.anthropic.com',
    defaultModel: 'claude-3-5-sonnet-20241022',
    requiresKey: true,
    description: 'Anthropic Claude 3.5 Sonnet / Haiku.'
  }
};

const PROVIDER_KEY_LINKS: Partial<Record<LLMProvider, { label: string; url: string }>> = {
  groq: { label: 'Get Free Groq API Key', url: 'https://console.groq.com/keys' },
  gemini: { label: 'Get Free Google Gemini Key', url: 'https://aistudio.google.com/apikey' },
  openrouter: { label: 'Get Free OpenRouter Key', url: 'https://openrouter.ai/keys' },
  openai: { label: 'Get OpenAI API Key', url: 'https://platform.openai.com/api-keys' },
  anthropic: { label: 'Get Anthropic API Key', url: 'https://console.anthropic.com/settings/keys' }
};

export const ProviderSettingsModal: React.FC<ProviderSettingsModalProps> = ({
  isOpen,
  config,
  preferences,
  onClose,
  onSaveConfig,
  onSavePreferences,
}) => {
  const [activeTab, setActiveTab] = useState<'ai' | 'cloud' | 'appearance'>('ai');
  const [form, setForm] = useState<LLMConfig>({ ...config });
  const [prefsForm, setPrefsForm] = useState<UserPreferences>({ ...preferences });
  const [firebaseForm, setFirebaseForm] = useState<FirebaseConfig>(() => getStoredFirebaseConfig());
  const [testing, setTesting] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  const [availableModels, setAvailableModels] = useState<ModelOption[]>([]);
  const [modelSearchQuery, setModelSearchQuery] = useState('');
  const [isCustomModel, setIsCustomModel] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateStatusText, setUpdateStatusText] = useState<string | null>(null);

  useEffect(() => {
    setForm({ ...config });
    setPrefsForm({ ...preferences });
    setFirebaseForm(getStoredFirebaseConfig());
    setTestResult(null);
    if (isOpen) {
      loadModelsForProvider(config.provider, config.baseUrl, config.apiKey);
      handleCheckUpdates();
    }
  }, [isOpen]);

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

  const loadModelsForProvider = async (provider: LLMProvider, baseUrl: string, apiKey?: string) => {
    setLoadingModels(true);
    try {
      const models = await fetchProviderModels(provider, baseUrl, apiKey);
      setAvailableModels(models);

      // Check if current form model is in the fetched list
      const matchingModel = models.find((m) => m.id === form.model);
      if (!matchingModel && models.length > 0) {
        // If the user's current model is not found, select the first available free model or first model
        const freeModel = models.find((m) => m.isFree) || models[0];
        setForm((prev) => ({ ...prev, model: freeModel.id }));
      }
    } catch (err) {
      console.warn('Failed to discover models:', err);
    } finally {
      setLoadingModels(false);
    }
  };

  const handleProviderChange = (p: LLMProvider) => {
    const preset = PROVIDER_PRESETS[p];
    setForm((prev) => ({
      ...prev,
      provider: p,
      baseUrl: preset.defaultUrl,
      model: preset.defaultModel,
    }));
    setTestResult(null);
    setModelSearchQuery('');
    setIsCustomModel(false);
    loadModelsForProvider(p, preset.defaultUrl, form.apiKey);
  };

  const handleApiKeyChange = (keyVal: string) => {
    setForm((prev) => ({ ...prev, apiKey: keyVal }));
    setTestResult(null);
  };

  const handleApiKeyBlur = () => {
    // When the user finishes entering their key, refresh the live model list
    if (form.apiKey.trim()) {
      loadModelsForProvider(form.provider, form.baseUrl, form.apiKey);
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
        await loadModelsForProvider(detected.provider, detected.baseUrl, '');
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
    saveFirebaseConfig(firebaseForm);
    initializeFirebaseServices();
    onClose();
  };

  const currentPreset = PROVIDER_PRESETS[form.provider];
  const keyLink = PROVIDER_KEY_LINKS[form.provider];

  // Filter models based on search query
  const filteredModels = useMemo(() => {
    if (!modelSearchQuery.trim()) return availableModels;
    const q = modelSearchQuery.toLowerCase();
    return availableModels.filter(
      (m) =>
        m.id.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        (m.description && m.description.toLowerCase().includes(q))
    );
  }, [availableModels, modelSearchQuery]);

  const freeCount = availableModels.filter((m) => m.isFree).length;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 select-none">
      <div className="w-full max-w-2xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-[#27272a] rounded-xl flex flex-col shadow-2xl overflow-hidden transition-colors max-h-[92vh]">
        {/* Header */}
        <div className="h-12 px-4 border-b border-slate-200 dark:border-[#27272a] flex items-center justify-between bg-slate-50 dark:bg-[#18181b] shrink-0">
          <div className="flex items-center space-x-2">
            <Settings className="w-4 h-4 text-slate-700 dark:text-[#a1a1aa]" />
            <div className="flex items-center space-x-1.5">
              <h2 className="text-xs font-semibold text-slate-900 dark:text-[#f5f5f7]">Settings &amp; Model Selection</h2>
              <span className="text-[10px] font-mono px-1.5 py-0.2 bg-slate-200 dark:bg-[#27272a] text-slate-600 dark:text-[#a1a1aa] rounded">v{CURRENT_APP_VERSION}</span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-[#f5f5f7] hover:bg-slate-200 dark:hover:bg-[#27272a] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 dark:border-[#27272a] bg-slate-100/60 dark:bg-black px-4 pt-1.5 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('ai')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium border-b-2 transition ${
              activeTab === 'ai'
                ? 'border-[#0071e3] text-[#0071e3] dark:text-[#0a84ff] bg-white dark:bg-[#18181b] rounded-t'
                : 'border-transparent text-slate-600 dark:text-[#a1a1aa] hover:text-slate-900 dark:hover:text-[#f5f5f7]'
            }`}
          >
            <Server className="w-3.5 h-3.5" />
            <span>AI Provider &amp; Free Models</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('cloud')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium border-b-2 transition ${
              activeTab === 'cloud'
                ? 'border-[#0071e3] text-[#0071e3] dark:text-[#0a84ff] bg-white dark:bg-[#18181b] rounded-t'
                : 'border-transparent text-slate-600 dark:text-[#a1a1aa] hover:text-slate-900 dark:hover:text-[#f5f5f7]'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>Firebase &amp; Cloud Sync</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('appearance')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium border-b-2 transition ${
              activeTab === 'appearance'
                ? 'border-[#0071e3] text-[#0071e3] dark:text-[#0a84ff] bg-white dark:bg-[#18181b] rounded-t'
                : 'border-transparent text-slate-600 dark:text-[#a1a1aa] hover:text-slate-900 dark:hover:text-[#f5f5f7]'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Appearance &amp; Updates</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1 bg-white dark:bg-[#121212]">
          {activeTab === 'ai' && (
            <>
              {/* Local Auto-Detect Banner */}
              <div className="p-3 rounded bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <Cpu className="w-4 h-4 text-[#0071e3]" />
                  <div>
                    <p className="text-xs font-medium text-slate-900 dark:text-[#f5f5f7]">Local Model Auto-Detection</p>
                    <p className="text-[11px] text-slate-500 dark:text-[#a1a1aa]">Scans LM Studio &amp; Ollama for active models</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAutoDetect}
                  disabled={detecting}
                  className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-normal bg-white dark:bg-[#27272a] hover:bg-slate-100 dark:hover:bg-[#3f3f46] text-slate-700 dark:text-[#f5f5f7] border border-slate-300 dark:border-[#3f3f46] transition shrink-0"
                >
                  {detecting ? <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" /> : <RefreshCw className="w-3.5 h-3.5 text-slate-500" />}
                  <span>{detecting ? 'Scanning...' : 'Auto-Detect'}</span>
                </button>
              </div>

              {/* Provider Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-[#f5f5f7] flex items-center gap-1.5">
                  <span>1. Choose AI Provider</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(Object.keys(PROVIDER_PRESETS) as LLMProvider[]).map((p) => {
                    const isSelected = form.provider === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => handleProviderChange(p)}
                        className={`p-2 rounded-lg text-left border transition flex flex-col justify-between ${
                          isSelected
                            ? 'bg-slate-100 dark:bg-[#1c1c1e] border-[#0071e3] text-slate-900 dark:text-[#f5f5f7] font-medium ring-1 ring-[#0071e3]'
                            : 'bg-white dark:bg-[#18181b] border-slate-200 dark:border-[#27272a] text-slate-700 dark:text-[#a1a1aa] hover:bg-slate-50 dark:hover:bg-[#1c1c1e]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium truncate">{PROVIDER_PRESETS[p].name.split(' ')[0]}</span>
                          {isSelected && <Check className="w-3 h-3 text-[#0071e3] dark:text-[#0a84ff]" />}
                        </div>
                        <span className="text-[10px] text-slate-400 dark:text-[#71717a] mt-0.5">
                          {p === 'mock' ? 'Offline' : p === 'lmstudio' || p === 'ollama' ? 'Local' : p === 'groq' || p === 'openrouter' || p === 'gemini' ? 'Free Cloud' : 'Cloud'}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-[#a1a1aa]">
                  {currentPreset.description}
                </p>
              </div>

              {/* API Key (Step 2 - Put Before Model Discovery) */}
              {currentPreset.requiresKey && (
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-800 dark:text-[#f5f5f7] flex items-center space-x-1.5">
                      <Key className="w-3.5 h-3.5 text-[#0071e3]" />
                      <span>2. Enter {currentPreset.name.split(' ')[0]} API Key</span>
                    </label>
                    {keyLink && (
                      <a
                        href={keyLink.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-[#0071e3] dark:text-[#0a84ff] hover:underline flex items-center space-x-1"
                      >
                        <span>{keyLink.label}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex items-center space-x-2">
                    <input
                      type="password"
                      value={form.apiKey}
                      onChange={(e) => handleApiKeyChange(e.target.value)}
                      onBlur={handleApiKeyBlur}
                      placeholder={`Paste your ${currentPreset.name.split(' ')[0]} API Key...`}
                      className="flex-1 bg-white dark:bg-[#1c1c1e] border border-slate-300 dark:border-[#27272a] rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#f5f5f7] font-mono focus:outline-none focus:border-[#0071e3]"
                    />
                    <button
                      type="button"
                      onClick={() => loadModelsForProvider(form.provider, form.baseUrl, form.apiKey)}
                      disabled={loadingModels}
                      className="px-2.5 py-1.5 rounded bg-white dark:bg-[#27272a] hover:bg-slate-100 dark:hover:bg-[#3f3f46] text-slate-700 dark:text-[#f5f5f7] border border-slate-300 dark:border-[#3f3f46] text-xs transition flex items-center space-x-1 shrink-0"
                      title="Fetch live available models from provider"
                    >
                      {loadingModels ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                      )}
                      <span>{loadingModels ? 'Loading...' : 'Scan Models'}</span>
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400 dark:text-[#71717a]">
                    Your key remains private on your device. Once entered, click <b>Scan Models</b> to list all available free and active models.
                  </p>
                </div>
              )}

              {/* Model Selection & Discovery Panel (Step 3) */}
              {form.provider !== 'mock' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-800 dark:text-[#f5f5f7] flex items-center space-x-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                      <span>3. Select AI Model</span>
                    </label>

                    <div className="flex items-center space-x-2">
                      {freeCount > 0 && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-medium">
                          {freeCount} Free Option{freeCount > 1 ? 's' : ''}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsCustomModel(!isCustomModel)}
                        className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-[#f5f5f7] underline"
                      >
                        {isCustomModel ? 'Pick from List' : 'Custom Model ID'}
                      </button>
                    </div>
                  </div>

                  {isCustomModel ? (
                    <div className="space-y-1">
                      <input
                        type="text"
                        value={form.model}
                        onChange={(e) => setForm({ ...form, model: e.target.value })}
                        placeholder="e.g. meta-llama/llama-3.3-70b-instruct:free"
                        className="w-full bg-white dark:bg-[#1c1c1e] border border-slate-300 dark:border-[#27272a] rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#f5f5f7] font-mono focus:outline-none focus:border-[#0071e3]"
                      />
                      <p className="text-[10px] text-slate-400 dark:text-[#71717a]">
                        Enter any exact model identifier supported by your provider endpoint.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {/* Search / Filter Input */}
                      {availableModels.length > 4 && (
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
                          <input
                            type="text"
                            value={modelSearchQuery}
                            onChange={(e) => setModelSearchQuery(e.target.value)}
                            placeholder="Filter models (e.g. llama, deepseek, qwen, free)..."
                            className="w-full bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] rounded pl-8 pr-3 py-1 text-xs text-slate-900 dark:text-[#f5f5f7] focus:outline-none focus:border-[#0071e3]"
                          />
                        </div>
                      )}

                      {/* Model Cards List */}
                      <div className="grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto p-0.5 border border-slate-200 dark:border-[#27272a] rounded bg-slate-50/50 dark:bg-black/50">
                        {loadingModels ? (
                          <div className="p-4 flex items-center justify-center space-x-2 text-xs text-slate-400">
                            <Loader2 className="w-4 h-4 animate-spin text-[#0071e3]" />
                            <span>Discovering models from {currentPreset.name.split(' ')[0]}...</span>
                          </div>
                        ) : filteredModels.length === 0 ? (
                          <div className="p-4 text-center text-xs text-slate-400">
                            No matching models found. Try clearing the filter or enter a custom model ID.
                          </div>
                        ) : (
                          filteredModels.map((opt) => {
                            const isSelected = form.model === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setForm({ ...form, model: opt.id })}
                                className={`p-2 rounded text-left border transition flex items-start justify-between ${
                                  isSelected
                                    ? 'bg-sky-50/80 dark:bg-[#1c1c1e] border-[#0071e3] text-slate-900 dark:text-[#f5f5f7] font-medium ring-1 ring-[#0071e3]'
                                    : 'bg-white dark:bg-[#18181b] border-slate-200 dark:border-[#27272a] text-slate-700 dark:text-[#a1a1aa] hover:bg-slate-100/70 dark:hover:bg-[#1c1c1e]'
                                }`}
                              >
                                <div className="space-y-0.5 pr-2 flex-1 min-w-0">
                                  <div className="flex items-center space-x-1.5 flex-wrap">
                                    <span className="text-xs font-semibold truncate">{opt.name}</span>
                                    {opt.isFree && (
                                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 uppercase tracking-wider">
                                        FREE
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[10px] text-slate-500 dark:text-[#a1a1aa] line-clamp-1">
                                    {opt.description || opt.id}
                                  </p>
                                  <p className="text-[9px] font-mono text-slate-400 dark:text-[#71717a] truncate">
                                    {opt.id}
                                  </p>
                                </div>

                                <div className="shrink-0 pt-0.5">
                                  {isSelected ? (
                                    <div className="w-4 h-4 rounded-full bg-[#0071e3] flex items-center justify-center text-white">
                                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                                    </div>
                                  ) : (
                                    <div className="w-4 h-4 rounded-full border border-slate-300 dark:border-[#38383a]" />
                                  )}
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Base URL (for custom endpoints or local servers) */}
              {form.provider !== 'mock' && form.provider !== 'gemini' && form.provider !== 'anthropic' && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-[#f5f5f7] flex items-center justify-between">
                    <span>API Base URL</span>
                    <span className="text-[10px] text-slate-400 font-mono">OpenAI-compatible</span>
                  </label>
                  <input
                    type="text"
                    value={form.baseUrl}
                    onChange={(e) => {
                      setForm({ ...form, baseUrl: e.target.value });
                    }}
                    onBlur={() => loadModelsForProvider(form.provider, form.baseUrl, form.apiKey)}
                    placeholder="http://localhost:1234/v1"
                    className="w-full bg-white dark:bg-[#1c1c1e] border border-slate-300 dark:border-[#27272a] rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#f5f5f7] font-mono focus:outline-none focus:border-[#0071e3]"
                  />
                </div>
              )}

              {/* Temperature */}
              <div className="space-y-1 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-[#f5f5f7]">Temperature</span>
                  <span className="font-mono text-slate-600 dark:text-[#a1a1aa]">{form.temperature}</span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="1.0"
                  step="0.05"
                  value={form.temperature}
                  onChange={(e) => setForm({ ...form, temperature: parseFloat(e.target.value) })}
                  className="w-full accent-[#0071e3]"
                />
                <div className="flex justify-between text-[10px] text-slate-400 dark:text-[#71717a]">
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

          {activeTab === 'cloud' && (
            <div className="space-y-4">
              {/* Firebase Cloud Info Banner */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Cloud className="w-4 h-4 text-[#0071e3]" />
                    <span className="font-semibold text-xs text-slate-800 dark:text-[#f5f5f7]">
                      Firebase Google Authentication &amp; Firestore
                    </span>
                  </div>
                  <a
                    href="https://console.firebase.google.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-[#0071e3] hover:underline flex items-center space-x-1 font-medium"
                  >
                    <span>Firebase Console</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-[#a1a1aa] leading-relaxed">
                  Enter your Firebase Project credentials below to enable <strong>Google Sign-In</strong> and auto-sync your architecture diagrams to the cloud.
                </p>
              </div>

              {/* Form Fields */}
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-[#f5f5f7]">
                    Firebase API Key <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="password"
                    value={firebaseForm.apiKey}
                    onChange={(e) => setFirebaseForm({ ...firebaseForm, apiKey: e.target.value.trim() })}
                    placeholder="AIzaSy..."
                    className="w-full px-3 py-1.5 bg-slate-100 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] rounded-lg text-xs font-mono text-slate-800 dark:text-[#f5f5f7] focus:outline-none focus:border-[#0071e3]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-[#f5f5f7]">
                      Project ID <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={firebaseForm.projectId}
                      onChange={(e) => setFirebaseForm({ ...firebaseForm, projectId: e.target.value.trim() })}
                      placeholder="diagram-ai-app"
                      className="w-full px-3 py-1.5 bg-slate-100 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] rounded-lg text-xs font-mono text-slate-800 dark:text-[#f5f5f7] focus:outline-none focus:border-[#0071e3]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-[#f5f5f7]">
                      Auth Domain
                    </label>
                    <input
                      type="text"
                      value={firebaseForm.authDomain}
                      onChange={(e) => setFirebaseForm({ ...firebaseForm, authDomain: e.target.value.trim() })}
                      placeholder="diagram-ai-app.firebaseapp.com"
                      className="w-full px-3 py-1.5 bg-slate-100 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] rounded-lg text-xs font-mono text-slate-800 dark:text-[#f5f5f7] focus:outline-none focus:border-[#0071e3]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600 dark:text-[#a1a1aa]">
                      Storage Bucket
                    </label>
                    <input
                      type="text"
                      value={firebaseForm.storageBucket}
                      onChange={(e) => setFirebaseForm({ ...firebaseForm, storageBucket: e.target.value.trim() })}
                      placeholder="app.appspot.com"
                      className="w-full px-2.5 py-1 bg-slate-100 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] rounded-lg text-xs font-mono text-slate-800 dark:text-[#f5f5f7] focus:outline-none focus:border-[#0071e3]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600 dark:text-[#a1a1aa]">
                      Messaging Sender ID
                    </label>
                    <input
                      type="text"
                      value={firebaseForm.messagingSenderId}
                      onChange={(e) => setFirebaseForm({ ...firebaseForm, messagingSenderId: e.target.value.trim() })}
                      placeholder="123456789"
                      className="w-full px-2.5 py-1 bg-slate-100 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] rounded-lg text-xs font-mono text-slate-800 dark:text-[#f5f5f7] focus:outline-none focus:border-[#0071e3]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600 dark:text-[#a1a1aa]">
                      App ID
                    </label>
                    <input
                      type="text"
                      value={firebaseForm.appId}
                      onChange={(e) => setFirebaseForm({ ...firebaseForm, appId: e.target.value.trim() })}
                      placeholder="1:12345:web:abcdef"
                      className="w-full px-2.5 py-1 bg-slate-100 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] rounded-lg text-xs font-mono text-slate-800 dark:text-[#f5f5f7] focus:outline-none focus:border-[#0071e3]"
                    />
                  </div>
                </div>
              </div>

              {/* Setup Guide Callout */}
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] text-[11px] text-slate-500 dark:text-[#a1a1aa] space-y-1.5">
                <p className="font-semibold text-slate-700 dark:text-[#f5f5f7]">Quick Setup Checklist:</p>
                <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                  <li>In Firebase Console, go to <strong>Authentication &gt; Sign-in method</strong> and enable <strong>Google</strong>.</li>
                  <li>In Firebase Console, go to <strong>Firestore Database</strong> and click <strong>Create database</strong>.</li>
                  <li>Copy your web app config from <strong>Project Settings</strong> and paste the keys above.</li>
                </ol>
              </div>
            </div>
          )}

          {activeTab === 'appearance' && (
            <div className="space-y-5">
              {/* Color Theme Selector */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700 dark:text-[#f5f5f7] flex items-center space-x-1.5">
                  <Sun className="w-3.5 h-3.5 text-slate-500" />
                  <span>Color Theme</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'light', label: 'Light', icon: Sun, desc: 'Classic Light UI' },
                    { id: 'dark', label: 'Dark', icon: Moon, desc: 'Pure Dark (macOS)' },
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
                            ? 'bg-slate-100 dark:bg-[#1c1c1e] border-[#0071e3] text-slate-900 dark:text-[#f5f5f7] font-medium ring-1 ring-[#0071e3]'
                            : 'bg-white dark:bg-[#18181b] border-slate-200 dark:border-[#27272a] text-slate-700 dark:text-[#a1a1aa] hover:bg-slate-50 dark:hover:bg-[#1c1c1e]'
                        }`}
                      >
                        <div className="flex items-center space-x-2 mb-1">
                          <Icon className={`w-4 h-4 ${isSelected ? 'text-[#0071e3] dark:text-[#0a84ff]' : 'text-slate-500'}`} />
                          <span className="text-xs font-medium">{t.label}</span>
                        </div>
                        <span className="text-[10px] text-slate-400 dark:text-[#71717a]">{t.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* UI Font Size / Scaling */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700 dark:text-[#f5f5f7] flex items-center space-x-1.5">
                  <Type className="w-3.5 h-3.5 text-slate-500" />
                  <span>UI Font Size &amp; Scaling</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'small', label: 'Compact', sample: '12px', desc: 'Maximum screen space' },
                    { id: 'medium', label: 'Standard', sample: '14px', desc: 'Default readability' },
                    { id: 'large', label: 'Comfortable', sample: '16px', desc: 'Larger text & controls' },
                    { id: 'xlarge', label: 'Extra Large', sample: '24px', desc: 'High visibility mode' }
                  ].map((f) => {
                    const isSelected = prefsForm.fontSize === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => handleFontSizeChange(f.id as FontSizeSetting)}
                        className={`p-3 rounded-lg border text-left transition flex flex-col justify-between ${
                          isSelected
                            ? 'bg-slate-100 dark:bg-[#1c1c1e] border-[#0071e3] text-slate-900 dark:text-[#f5f5f7] font-medium ring-1 ring-[#0071e3]'
                            : 'bg-white dark:bg-[#18181b] border-slate-200 dark:border-[#27272a] text-slate-700 dark:text-[#a1a1aa] hover:bg-slate-50 dark:hover:bg-[#1c1c1e]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium">{f.label}</span>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-[#a1a1aa] bg-slate-200 dark:bg-[#27272a] px-1 py-0.2 rounded">
                            {f.sample}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 dark:text-[#71717a]">{f.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* App Version & In-App Update Center */}
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center space-x-2">
                      <p className="text-xs font-semibold text-slate-800 dark:text-[#f5f5f7]">Diagram AI Desktop</p>
                      <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-[#27272a] text-slate-700 dark:text-[#a1a1aa] font-medium">v{CURRENT_APP_VERSION}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-[#a1a1aa] mt-0.5">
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
                      className="px-2.5 py-1 rounded bg-white dark:bg-[#27272a] hover:bg-slate-100 dark:hover:bg-[#3f3f46] text-slate-700 dark:text-[#f5f5f7] border border-slate-300 dark:border-[#3f3f46] text-[11px] font-medium transition flex items-center space-x-1"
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
        <div className="h-12 px-4 border-t border-slate-200 dark:border-[#27272a] bg-slate-50 dark:bg-[#18181b] flex items-center justify-between shrink-0">
          {activeTab === 'ai' ? (
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-normal bg-white dark:bg-[#27272a] hover:bg-slate-100 dark:hover:bg-[#3f3f46] text-slate-700 dark:text-[#f5f5f7] border border-slate-300 dark:border-[#3f3f46] transition"
            >
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" /> : <Server className="w-3.5 h-3.5 text-slate-500" />}
              <span>{testing ? 'Testing...' : 'Test Connection'}</span>
            </button>
          ) : (
            <span className="text-[11px] text-slate-400 dark:text-[#71717a]">Appearance applies instantly</span>
          )}

          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="px-3 py-1 rounded text-xs font-normal text-slate-600 dark:text-[#a1a1aa] hover:text-slate-900 dark:hover:text-[#f5f5f7] hover:bg-slate-200 dark:hover:bg-[#27272a] transition"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="px-3 py-1 rounded text-xs font-medium bg-[#0071e3] hover:bg-[#0077ed] text-white transition"
            >
              Save Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


