import React, { useState, useEffect } from 'react';
import {
  X,
  Settings,
  Server,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw
} from 'lucide-react';
import type { LLMConfig, LLMProvider } from '../types';
import { testLLMConnection, detectActiveLocalModel, fetchAvailableModels } from '../services/llmService';

interface ProviderSettingsModalProps {
  isOpen: boolean;
  config: LLMConfig;
  onClose: () => void;
  onSaveConfig: (newConfig: LLMConfig) => void;
}

const PROVIDER_PRESETS: Record<
  LLMProvider,
  { name: string; defaultUrl: string; defaultModel: string; requiresKey: boolean; description: string }
> = {
  openrouter: {
    name: 'OpenRouter (Free / Cloud)',
    defaultUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openrouter/free',
    requiresKey: true,
    description: 'Access hundreds of cloud models including fast free models (OpenRouter Free Router, DeepSeek, Qwen 3.8, Nemotron).'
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
    name: 'Google Gemini',
    defaultUrl: 'https://generativelanguage.googleapis.com',
    defaultModel: 'gemini-1.5-flash',
    requiresKey: true,
    description: 'Fast Google Gemini cloud model with generous free tier.'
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

const OPENROUTER_SUGGESTIONS = [
  { id: 'openrouter/free', name: 'OpenRouter Free Auto-Router (Recommended)' },
  { id: 'meta-llama/llama-3.3-70b-instruct:free', name: 'Llama 3.3 70B (Free)' },
  { id: 'deepseek/deepseek-chat:free', name: 'DeepSeek Chat (Free)' },
  { id: 'deepseek/deepseek-r1:free', name: 'DeepSeek R1 Reasoner (Free)' },
  { id: 'mistralai/mistral-small-3.1-24b-instruct:free', name: 'Mistral Small 24B (Free)' },
  { id: 'google/gemini-2.0-flash-exp:free', name: 'Google Gemini 2.0 Flash (Free)' },
  { id: 'qwen/qwen-2.5-72b-instruct:free', name: 'Qwen 2.5 72B (Free)' },
  { id: 'nvidia/nemotron-3.5-lightning:free', name: 'NVIDIA Nemotron 3.5 Lightning (Free)' },
  { id: 'openai/gpt-4o-mini', name: 'OpenAI GPT-4o Mini' },
  { id: 'anthropic/claude-3.5-sonnet', name: 'Claude 3.5 Sonnet' }
];

export const ProviderSettingsModal: React.FC<ProviderSettingsModalProps> = ({
  isOpen,
  config,
  onClose,
  onSaveConfig,
}) => {
  const [form, setForm] = useState<LLMConfig>({ ...config });
  const [testing, setTesting] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [detectedModels, setDetectedModels] = useState<string[]>([]);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    setForm({ ...config });
    setTestResult(null);
    if (isOpen && (config.provider === 'lmstudio' || config.provider === 'ollama')) {
      loadDiscoveredModels(config.baseUrl);
    }
  }, [isOpen, config]);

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

  const handleSave = () => {
    onSaveConfig(form);
    onClose();
  };

  const currentPreset = PROVIDER_PRESETS[form.provider];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 select-none">
      <div className="w-full max-w-xl bg-white border border-slate-200 rounded-lg flex flex-col shadow-xl overflow-hidden">
        {/* Header */}
        <div className="h-12 px-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center space-x-2">
            <Settings className="w-4 h-4 text-slate-700" />
            <div>
              <h2 className="text-xs font-semibold text-slate-900">Provider &amp; Model Settings</h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-800 hover:bg-slate-200 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {/* Auto-Detect Banner */}
          <div className="p-3 rounded bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-900">Local Model Auto-Detection</p>
              <p className="text-[11px] text-slate-500">Scans LM Studio &amp; Ollama for active models</p>
            </div>
            <button
              type="button"
              onClick={handleAutoDetect}
              disabled={detecting}
              className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-normal bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition shrink-0"
            >
              {detecting ? <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" /> : <RefreshCw className="w-3.5 h-3.5 text-slate-500" />}
              <span>{detecting ? 'Scanning...' : 'Auto-Detect'}</span>
            </button>
          </div>

          {/* Provider Selection */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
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
                        ? 'bg-slate-100 border-[#29b5e8] text-slate-900 font-medium'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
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
            <p className="text-[11px] text-slate-500 mt-1">
              {currentPreset.description}
            </p>
          </div>

          {/* Base URL (if applicable) */}
          {form.provider !== 'mock' && form.provider !== 'gemini' && form.provider !== 'anthropic' && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 flex items-center justify-between">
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
                className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900 font-mono focus:outline-none focus:border-[#29b5e8]"
              />
            </div>
          )}

          {/* Model Name */}
          {form.provider !== 'mock' && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 flex items-center justify-between">
                <span>Model Identifier</span>
                {detectedModels.length > 0 && (
                  <span className="text-[10px] text-emerald-600 font-medium">
                    {detectedModels.length} model(s) detected
                  </span>
                )}
              </label>

              {detectedModels.length > 0 ? (
                <div className="space-y-1">
                  <select
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900 font-mono focus:outline-none focus:border-[#29b5e8]"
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
                    className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900 font-mono focus:outline-none focus:border-[#29b5e8]"
                  />

                  {form.provider === 'openrouter' && (
                    <div className="space-y-1 pt-1">
                      <span className="text-[10px] text-slate-400 font-medium uppercase">Popular Models:</span>
                      <div className="flex flex-wrap gap-1">
                        {OPENROUTER_SUGGESTIONS.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setForm({ ...form, model: item.id })}
                            className={`text-[10px] px-2 py-0.5 rounded border transition ${
                              form.model === item.id
                                ? 'bg-slate-200 border-[#29b5e8] text-slate-900 font-medium'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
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

          {/* API Key (if required) */}
          {currentPreset.requiresKey && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 flex items-center justify-between">
                <span>API Key</span>
              </label>
              <input
                type="password"
                value={form.apiKey}
                onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
                placeholder={`Enter your ${currentPreset.name} API Key...`}
                className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900 font-mono focus:outline-none focus:border-[#29b5e8]"
              />
              <p className="text-[10px] text-slate-400">
                Key is stored only in your local browser session.
              </p>
            </div>
          )}

          {/* Temperature */}
          <div className="space-y-1 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">Temperature</span>
              <span className="font-mono text-slate-600">{form.temperature}</span>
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
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border border-red-200 text-red-800'
              }`}
            >
              {testResult.success ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
              )}
              <span className="leading-tight">{testResult.message}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="h-12 px-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <button
            type="button"
            onClick={handleTest}
            disabled={testing}
            className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-normal bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition"
          >
            {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" /> : <Server className="w-3.5 h-3.5 text-slate-500" />}
            <span>{testing ? 'Testing...' : 'Test Connection'}</span>
          </button>

          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="px-3 py-1 rounded text-xs font-normal text-slate-600 hover:text-slate-900 hover:bg-slate-200 transition"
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
