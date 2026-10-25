export type LLMProvider = 'openrouter' | 'lmstudio' | 'ollama' | 'gemini' | 'openai' | 'groq' | 'anthropic' | 'mock';

export type PlanType = 'TRIAL' | 'TRIAL_EXPIRED' | 'BASIC' | 'ENGINEER' | 'PREMIUM';

export type DiagramComplexity = 'enterprise' | 'standard' | 'minimal';

export interface LLMConfig {
  provider: LLMProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
}

export interface ModelOption {
  id: string;
  name: string;
  description?: string;
  isFree?: boolean;
  contextLength?: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  xmlSnippet?: string;
  status?: 'pending' | 'success' | 'error';
  errorMessage?: string;
}

export interface DiagramHistoryItem {
  id: string;
  timestamp: number;
  title: string;
  prompt: string;
  xml: string;
}

export type DiagramCategory = 'architecture' | 'flowchart' | 'sequence' | 'erd' | 'mindmap' | 'network' | 'cicd';

export type AppTheme = 'light' | 'dark' | 'system';
export type FontSizeSetting = 'small' | 'medium' | 'large' | 'xlarge' | number;

export type ColorPalette = 'default' | 'ocean' | 'emerald' | 'amber' | 'purple' | 'cyberpunk' | 'monochrome' | 'ieee_paper' | 'acm_paper' | 'nature_viridis';

export interface UserPreferences {
  theme: AppTheme;
  fontSize: FontSizeSetting;
}

export interface SampleTemplate {
  id: string;
  title: string;
  category: DiagramCategory;
  description: string;
  prompt: string;
  xml: string;
  iconName: string;
}

export interface AppUpdateInfo {
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseNotes?: string;
  downloadUrl?: string;
  assetName?: string;
  publishedAt?: string;
}

export interface GenerationStep {
  step: number;
  label: string;
}

