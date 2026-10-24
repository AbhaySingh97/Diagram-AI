import type { ChatMessage, LLMConfig, LLMProvider, ModelOption } from '../types';
import { DRAWIO_SYSTEM_PROMPT } from './promptTemplates';
import { extractXmlFromResponse } from './xmlParser';
import { generateProceduralDiagram } from './proceduralGenerator';
import { generateAgentDiagramWalkthrough } from './agentWalkthroughService';
import { applyElkLayoutToXml } from './elkLayoutEngine';
import { recompileXmlWithMultiRoutePrecision } from './architectureGraphEngine';

/**
 * Automatically discovers any running local models (from LM Studio on port 1234 or Ollama on port 11434)
 */
export async function detectActiveLocalModel(): Promise<{
  provider: LLMProvider;
  model: string;
  baseUrl: string;
  availableModels: string[];
} | null> {
  const isChatModel = (name: string) => !name.toLowerCase().includes('embed');

  const lmStudioUrls = [
    'http://localhost:1234/v1/models',
    'http://127.0.0.1:1234/v1/models'
  ];

  for (const url of lmStudioUrls) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1200);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        const data = await res.json();
        if (data && data.data && Array.isArray(data.data) && data.data.length > 0) {
          const allModels = data.data.map((m: any) => m.id || m.name).filter(Boolean);
          const chatModels = allModels.filter(isChatModel);
          const selectedModel = chatModels[0] || allModels[0];
          if (selectedModel) {
            const baseUrl = url.replace('/models', '');
            return {
              provider: 'lmstudio',
              model: selectedModel,
              baseUrl,
              availableModels: chatModels.length > 0 ? chatModels : allModels
            };
          }
        }
      }
    } catch {}
  }

  // 2. Try Ollama endpoints
  const ollamaUrls = [
    'http://localhost:11434/v1/models',
    'http://127.0.0.1:11434/v1/models',
    'http://localhost:11434/api/tags',
    'http://127.0.0.1:11434/api/tags'
  ];

  for (const url of ollamaUrls) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1200);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        const data = await res.json();
        let models: string[] = [];
        if (data?.data && Array.isArray(data.data)) {
          models = data.data.map((m: any) => m.id || m.name).filter(Boolean);
        } else if (data?.models && Array.isArray(data.models)) {
          models = data.models.map((m: any) => m.name || m.model).filter(Boolean);
        }

        const chatModels = models.filter(isChatModel);
        const selectedModel = chatModels[0] || models[0];

        if (selectedModel) {
          const isV1 = url.includes('/v1/');
          const baseUrl = isV1
            ? url.replace('/models', '')
            : url.replace('/api/tags', '/v1');
          return {
            provider: 'ollama',
            model: selectedModel,
            baseUrl,
            availableModels: chatModels.length > 0 ? chatModels : models
          };
        }
      }
    } catch {}
  }

  return null;
}

export const GROQ_CURATED_MODELS: ModelOption[] = [
  { id: 'llama-3.3-70b-versatile', name: 'Llama 3.3 70B Versatile (Recommended)', description: 'Flagship Meta model • 128k context • Exceptional complex XML & architecture', isFree: true },
  { id: 'llama-3.1-8b-instant', name: 'Llama 3.1 8B Instant (Ultra-Fast)', description: 'High-throughput 30,000 TPM limit • 128k context • Zero-latency generation', isFree: true },
  { id: 'deepseek-r1-distill-llama-70b', name: 'DeepSeek R1 Distill 70B', description: 'Deep reasoning model for intricate topologies & systems design', isFree: true },
  { id: 'qwen-2.5-32b', name: 'Qwen 2.5 32B', description: 'High-precision coding & structured schema synthesis', isFree: true },
  { id: 'gemma2-9b-it', name: 'Gemma 2 9B IT', description: 'Google lightweight high-efficiency instruction tuned model', isFree: true }
];

export const OPENROUTER_CURATED_MODELS: ModelOption[] = [
  { id: 'openrouter/free', name: 'OpenRouter Free (Auto Router)', description: 'Recommended • Auto-routes to top available free coding & architecture models', isFree: true },
  { id: 'qwen/qwen3.8-27b:free', name: 'Qwen 3.8 27B (Free)', description: 'Industry benchmark for code, architecture & XML synthesis', isFree: true },
  { id: 'nvidia/nemotron-3.5-lightning:free', name: 'NVIDIA Nemotron 3.5 Lightning (Free)', description: 'Ultra-fast reasoning model for complex systems & topologies', isFree: true },
  { id: 'google/gemma-4-31b-it:free', name: 'Google Gemma 4 31B (Free)', description: 'Google high-capability system design & architecture model', isFree: true },
  { id: 'google/gemma-4-26b-a4b-it:free', name: 'Google Gemma 4 26B (Free)', description: 'Google advanced reasoning & multi-tier diagramming', isFree: true },
  { id: 'nex-agi/nex-n2.5-pro:free', name: 'NEX N2.5 Pro (Free)', description: 'Agentic coding model specialized in verified architecture generation', isFree: true },
  { id: 'nex-agi/nex-n2.5-mini:free', name: 'NEX N2.5 Mini (Free)', description: 'Fast agentic reasoning model for quick diagram updates', isFree: true },
  { id: 'cohere/north-mini-code:free', name: 'Cohere North Mini Code (Free)', description: 'Specialized code & structured XML generation', isFree: true },
  { id: 'z-ai/glm-5.2:free', name: 'GLM 5.2 (Free)', description: 'High-precision general intelligence & system layout model', isFree: true },
  { id: 'openai/gpt-oss-120b', name: 'OpenAI GPT OSS 120B', description: 'OpenAI open-weights 120B flagship model', isFree: false },
  { id: 'deepseek/deepseek-v4-flash-latest', name: 'DeepSeek V4 Flash Latest', description: 'Flagship deep reasoning & low latency', isFree: false },
  { id: 'google/gemini-3.7-flash', name: 'Gemini 3.7 Flash', description: 'Next-gen Google multimodal reasoning', isFree: false },
  { id: 'anthropic/claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet', description: 'Industry gold standard for complex Draw.io vector graphs', isFree: false },
  { id: 'openai/gpt-4o', name: 'GPT-4o', description: 'Flagship OpenAI multimodal intelligence', isFree: false }
];

export const GEMINI_CURATED_MODELS: ModelOption[] = [
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash (Recommended)', description: 'Latest ultra-fast model • Exceptional XML precision • Generous Free Tier', isFree: true },
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', description: 'Deep architectural reasoning & massive complex systems • Free Tier', isFree: true },
  { id: 'gemini-2.0-flash-exp', name: 'Gemini 2.0 Flash Exp', description: 'Experimental next-gen Flash • Free Tier', isFree: true }
];

export const OPENAI_CURATED_MODELS: ModelOption[] = [
  { id: 'gpt-4o', name: 'GPT-4o (Recommended)', description: 'High-capability system design & vector XML', isFree: false },
  { id: 'gpt-4o-mini', name: 'GPT-4o Mini (Fast & Intelligent)', description: 'Cost-effective, high-speed OpenAI model', isFree: false },
  { id: 'o3-mini', name: 'o3-mini (Reasoning)', description: 'STEM & deep architectural reasoning', isFree: false },
  { id: 'o1', name: 'o1 (Deep Reasoner)', description: 'Advanced reasoning for complex topologies', isFree: false }
];

export const ANTHROPIC_CURATED_MODELS: ModelOption[] = [
  { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet (Recommended)', description: 'Industry gold standard for complex XML & architecture', isFree: false },
  { id: 'claude-3-5-haiku-20241022', name: 'Claude 3.5 Haiku', description: 'Ultra-fast low-latency Claude', isFree: false }
];

export const GROQ_FALLBACK_MODELS: string[] = [
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'deepseek-r1-distill-llama-70b',
  'qwen-2.5-32b',
  'gemma2-9b-it'
];

export const OPENROUTER_FALLBACK_MODELS: string[] = [
  'openrouter/free',
  'qwen/qwen3.8-27b:free',
  'nvidia/nemotron-3.5-lightning:free',
  'google/gemma-4-31b-it:free',
  'google/gemma-4-26b-a4b-it:free',
  'nex-agi/nex-n2.5-pro:free',
  'nex-agi/nex-n2.5-mini:free',
  'cohere/north-mini-code:free',
  'z-ai/glm-5.2:free'
];

/**
 * Sanitizes conversation history before sending to the LLM.
 * Strips huge XML blocks from prior turns to conserve context window & prevent 429 TPM rate limits.
 */
export function sanitizeHistoryForPrompt(history: ChatMessage[]): Array<{ role: 'user' | 'assistant'; content: string }> {
  const valid = history.filter(
    (m) =>
      (m.role === 'user' || m.role === 'assistant') &&
      m.content &&
      !m.content.includes('Welcome to **Draw.io AI**') &&
      !m.content.includes('*(Cloud API hit rate limit') &&
      m.status !== 'error'
  );

  return valid.slice(-2).map((m) => {
    let text = m.content;
    // Strip everything from ```xml or <mxfile or <mxGraphModel to the end or closing tag (even if unclosed)
    text = text.replace(/```xml[\s\S]*?(```|$)/gi, '[Diagram XML generated and loaded on canvas]').trim();
    text = text.replace(/<mxfile[\s\S]*?(<\/mxfile>|$)/gi, '[Diagram XML generated and loaded on canvas]').trim();
    text = text.replace(/<mxGraphModel[\s\S]*?(<\/mxGraphModel>|$)/gi, '[Diagram XML generated and loaded on canvas]').trim();
    text = text.replace(/<mxCell[\s\S]*?(<\/mxCell>|\/>|$)/gi, '').trim();
    text = text.replace(/<!--[\s\S]*?-->/gi, '').trim();
    text = text.replace(/\n{3,}/g, '\n\n').trim();
    if (text.length > 250) {
      text = text.slice(0, 250) + '...';
    }
    return {
      role: m.role as 'user' | 'assistant',
      content: text || 'Diagram generated and updated on canvas.'
    };
  });
}

/**
 * Dynamically queries the provider's /models API when an API key (or URL) is provided,
 * filtering and prioritizing free and available models.
 */
export async function fetchProviderModels(
  provider: LLMProvider,
  baseUrl: string,
  apiKey?: string
): Promise<ModelOption[]> {
  const key = apiKey?.trim() || '';

  if (provider === 'mock') {
    return [{ id: 'offline-simulator', name: 'Offline Simulator', description: 'Built-in Procedural Engine', isFree: true }];
  }

  // 1. Groq dynamic discovery
  if (provider === 'groq') {
    if (key) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);
        const res = await fetch('https://api.groq.com/openai/v1/models', {
          headers: { Authorization: `Bearer ${key}` },
          signal: controller.signal
        });
        clearTimeout(timeout);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.data) && data.data.length > 0) {
            const isNonChat = /whisper|audio|guard|tts|embed|distil-whisper/i;
            const liveModels: ModelOption[] = data.data
              .filter((m: any) => m.id && !isNonChat.test(m.id))
              .map((m: any) => {
                const curated = GROQ_CURATED_MODELS.find((c) => c.id === m.id);
                return {
                  id: m.id,
                  name: curated ? curated.name : m.id,
                  description: curated?.description || `Context: ${m.context_window ? (m.context_window / 1024).toFixed(0) + 'k' : 'Standard'}`,
                  isFree: true,
                  contextLength: m.context_window
                };
              });
            if (liveModels.length > 0) {
              return liveModels;
            }
          }
        }
      } catch (err) {
        console.warn('Could not fetch live Groq models, returning curated list:', err);
      }
    }
    return GROQ_CURATED_MODELS;
  }

  // 2. OpenRouter dynamic discovery
  if (provider === 'openrouter') {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const res = await fetch('https://openrouter.ai/api/v1/models', { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.data) && data.data.length > 0) {
          const freeList: ModelOption[] = [];
          const paidList: ModelOption[] = [];

          // Always ensure openrouter/free is at the top of the free models list
          freeList.push({
            id: 'openrouter/free',
            name: 'OpenRouter Free (Auto Router)',
            description: 'Recommended • Auto-routes to available free high-speed models',
            isFree: true
          });

          const isOptimalDiagramModel = (id: string, name: string) => {
            const s = (id + ' ' + name).toLowerCase();
            // Filter out non-diagram, audio, embedding, safety, or domain-restricted models
            if (/whisper|audio|speech|lyria|clip|music|voice|tts|embed|rerank|search|guard|safety|moderation|fin|sante|vl:free|liquid\/lfm/i.test(s)) {
              return false;
            }
            return /free$|coder|instruct|reason|chat|qwen|llama|deepseek|gemini|claude|gpt|o1|o3|mistral|gemma|nemotron|glm|north-mini|nex-n/i.test(s);
          };

          for (const m of data.data) {
            if (m.id === 'openrouter/free') continue;
            if (!isOptimalDiagramModel(m.id, m.name || '')) continue;

            const isFree =
              m.id.endsWith(':free') ||
              (m.pricing?.prompt === '0' && m.pricing?.completion === '0');
            const opt: ModelOption = {
              id: m.id,
              name: m.name || m.id,
              description: isFree
                ? `100% Free • ${m.context_length ? (m.context_length / 1024).toFixed(0) + 'k context' : 'Free'}`
                : `${m.context_length ? (m.context_length / 1024).toFixed(0) + 'k context' : 'Paid'}`,
              isFree,
              contextLength: m.context_length
            };
            if (isFree) freeList.push(opt);
            else if (paidList.length < 25) paidList.push(opt);
          }

          if (freeList.length > 0) {
            return [...freeList, ...paidList];
          }
        }
      }
    } catch (err) {
      console.warn('Could not fetch live OpenRouter models, returning curated list:', err);
    }
    return OPENROUTER_CURATED_MODELS;
  }

  // 3. Google Gemini dynamic discovery
  if (provider === 'gemini') {
    if (key) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`, {
          signal: controller.signal
        });
        clearTimeout(timeout);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.models) && data.models.length > 0) {
            const chatModels = data.models
              .filter(
                (m: any) =>
                  Array.isArray(m.supportedGenerationMethods) &&
                  m.supportedGenerationMethods.includes('generateContent') &&
                  !m.name.includes('embedding') &&
                  !m.name.includes('aqa') &&
                  !m.name.includes('imagen')
              )
              .map((m: any) => {
                const cleanId = m.name.replace(/^models\//, '');
                const isFlash = cleanId.includes('flash');
                return {
                  id: cleanId,
                  name: m.displayName || cleanId,
                  description: m.description ? m.description.slice(0, 90) + '...' : 'Google Gemini model',
                  isFree: isFlash || cleanId.includes('1.5') || cleanId.includes('2.0') || cleanId.includes('2.5')
                };
              });
            if (chatModels.length > 0) {
              return chatModels;
            }
          }
        }
      } catch (err) {
        console.warn('Could not fetch live Gemini models, returning curated list:', err);
      }
    }
    return GEMINI_CURATED_MODELS;
  }

  // 4. OpenAI dynamic discovery
  if (provider === 'openai') {
    if (key) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);
        const res = await fetch('https://api.openai.com/v1/models', {
          headers: { Authorization: `Bearer ${key}` },
          signal: controller.signal
        });
        clearTimeout(timeout);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.data) && data.data.length > 0) {
            const chatModels: ModelOption[] = data.data
              .filter(
                (m: any) =>
                  m.id.startsWith('gpt-') ||
                  m.id.startsWith('o1') ||
                  m.id.startsWith('o3') ||
                  m.id.startsWith('chatgpt-')
              )
              .map((m: any) => ({
                id: m.id,
                name: m.id,
                description: 'OpenAI API Model',
                isFree: false
              }));
            if (chatModels.length > 0) {
              return chatModels;
            }
          }
        }
      } catch (err) {
        console.warn('Could not fetch live OpenAI models, returning curated list:', err);
      }
    }
    return OPENAI_CURATED_MODELS;
  }

  // 5. Anthropic
  if (provider === 'anthropic') {
    return ANTHROPIC_CURATED_MODELS;
  }

  // 6. LM Studio & Ollama (Local)
  if (provider === 'lmstudio' || provider === 'ollama') {
    const list = await fetchAvailableModels(baseUrl);
    if (list.length > 0) {
      return list.map((m) => ({
        id: m,
        name: m,
        description: `Local model loaded on ${provider.toUpperCase()}`,
        isFree: true
      }));
    }
    return [
      {
        id: provider === 'lmstudio' ? 'gpt-oss-20b' : 'qwen2.5-coder:7b',
        name: provider === 'lmstudio' ? 'LM Studio Default' : 'Ollama Default',
        description: 'Local execution (100% Free)',
        isFree: true
      }
    ];
  }

  return [];
}

/**
 * Fetch list of all loaded / available models from an OpenAI-compatible endpoint
 */
export async function fetchAvailableModels(baseUrl: string): Promise<string[]> {
  try {
    let cleanBase = baseUrl.trim().replace(/\/+$/, '');
    const url = cleanBase.endsWith('/models') ? cleanBase : `${cleanBase}/models`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (res.ok) {
      const data = await res.json();
      let list: string[] = [];
      if (data?.data && Array.isArray(data.data)) {
        list = data.data.map((m: any) => m.id || m.name).filter(Boolean);
      } else if (data?.models && Array.isArray(data.models)) {
        list = data.models.map((m: any) => m.name || m.model).filter(Boolean);
      }
      const chatOnly = list.filter((m) => !m.toLowerCase().includes('embed'));
      return chatOnly.length > 0 ? chatOnly : list;
    }
  } catch {}
  return [];
}


/**
 * Determines whether a user prompt is an iterative modification of the existing diagram
 * (e.g. "Add Redis cache", "Change color to green") versus a brand-new diagram request
 * (e.g. "Draw water monitoring embedded system", "Create an AI solar panel architecture").
 */
export function isRefinementPrompt(prompt: string): boolean {
  if (!prompt || typeof prompt !== 'string') return false;
  const p = prompt.trim().toLowerCase();

  // If prompt explicitly requests creating/drawing a new diagram or architecture from scratch
  if (
    /^(?:create|draw|design|build|generate|make)\s+(?:an?|the)?\s*(?:new|fresh|complete|full|entire|professional)?\s*(?:architecture|diagram|system|flowchart|erd|pipeline|topology|schema|network)\b/i.test(p) ||
    /^(?:draw|create|design|build)\s+[a-z0-9]/i.test(p)
  ) {
    return false;
  }

  // Refinement keywords
  const refinementPatterns = [
    /^(?:add|insert|attach|append|include)\b/i,
    /^(?:remove|delete|drop|strip|prune)\b/i,
    /^(?:change|modify|update|edit|rename|replace|reorganize|restyle|recolor|color|align|fix|convert|switch)\b/i,
    /^(?:connect|link|wire|route)\b/i,
    /^(?:make|set)\s+(?:it|the|this|all|nodes|boxes|background|layout|arrows)\b/i,
    /\b(?:in between|between|next to|above|below|to the existing|into the existing|in the existing)\b/i
  ];

  return refinementPatterns.some((pattern) => pattern.test(p));
}

export async function generateDiagramXml(
  prompt: string,
  history: ChatMessage[],
  config: LLMConfig,
  currentXml?: string,
  diffSummary?: string
): Promise<{ textResponse: string; xml: string | null }> {
  if (config.provider === 'mock') {
    const procedural = generateProceduralDiagram(prompt);
    return {
      textResponse: procedural.description,
      xml: procedural.xml
    };
  }

  // Validate API key for cloud providers
  const isCloudProvider = config.provider !== 'lmstudio' && config.provider !== 'ollama';
  if (isCloudProvider && !config.apiKey?.trim()) {
    throw new Error('API Key is missing. Please click Settings (gear icon in the top right) to enter your API key.');
  }

  // Auto-migrate retired or decommissioned model IDs
  let activeConfig = { ...config };
  if (activeConfig.provider === 'groq') {
    const isDecommissioned =
      !activeConfig.model ||
      activeConfig.model === 'llama3-8b-8192' ||
      activeConfig.model === 'llama3-70b-8192' ||
      activeConfig.model.startsWith('groq/compound') ||
      activeConfig.model === 'mixtral-8x7b-32768';
    if (isDecommissioned) {
      activeConfig.model = 'llama-3.3-70b-versatile';
    }
  }

  // Full un-truncated existing diagram XML context ONLY for refinement requests
  let cleanXmlContext = '';
  const isRefinement = isRefinementPrompt(prompt);
  if (isRefinement && currentXml && currentXml.trim()) {
    let clean = currentXml.trim();
    if (clean.length > 15000) {
      clean = clean.slice(0, 15000) + '\n<!-- [remaining diagram elements preserved on canvas] -->';
    }
    const diffNotice = diffSummary && !diffSummary.includes('No visual changes')
      ? `\nRECENT USER MANUAL CANVAS CHANGES:\n• ${diffSummary}\n`
      : '';

    cleanXmlContext = `\n\nCURRENT EXISTING DIAGRAM XML (modify/extend this diagram):\n\`\`\`xml\n${clean}\n\`\`\`${diffNotice}\nSURGICAL EDIT & EXTENSION INSTRUCTIONS:\n- You are updating an EXISTING Draw.io diagram.\n- PRESERVE existing node IDs, positions, and styles unless the user explicitly requested modifying or deleting them.\n- When adding new components, place them adjacent to their connected nodes and wire them with orthogonal protocol-labeled edges.\n- Return the complete updated Draw.io XML inside an \`\`\`xml block.`;
  }

  let effectiveSystemPrompt = cleanXmlContext
    ? `${DRAWIO_SYSTEM_PROMPT}${cleanXmlContext}`
    : DRAWIO_SYSTEM_PROMPT;
  let effectiveUserPrompt = prompt;

  if (prompt.includes('DOCUMENT CONTENT:') && prompt.includes('You are a Principal Enterprise Systems Architect')) {
    effectiveSystemPrompt = cleanXmlContext ? `${prompt}${cleanXmlContext}` : prompt;
    effectiveUserPrompt = 'Please analyze the document and compile the complete production-grade architecture diagram following the 4-phase protocol.';
  }

  try {
    let result: { textResponse: string; xml: string | null };
    switch (activeConfig.provider) {
      case 'gemini':
        result = await callGeminiApi(effectiveUserPrompt, history, activeConfig, effectiveSystemPrompt);
        break;
      case 'anthropic':
        result = await callAnthropicApi(effectiveUserPrompt, history, activeConfig, effectiveSystemPrompt);
        break;
      case 'lmstudio':
      case 'ollama':
      case 'openai':
      case 'groq':
      default:
        result = await callOpenAICompatibleApi(effectiveUserPrompt, history, activeConfig, effectiveSystemPrompt);
        break;
    }

    // Validate that the model produced valid XML with at least 2 vertex nodes
    if (!result.xml || (result.xml.match(/vertex="1"/gi) || []).length < 2) {
      throw new Error(
        `The AI model (${activeConfig.model || activeConfig.provider}) responded, but did not return complete Draw.io XML with diagram nodes. Please try selecting a different model (e.g. Llama 3.1 8B Instant or Llama 3.3 70B) in Settings or click retry.`
      );
    }

    let finalXml = result.xml;
    if (!isRefinement && finalXml) {
      // Check if the AI output has collapsed/stacked coordinates or is an infrastructure request
      const xMatches = Array.from(finalXml.matchAll(/x="([^"]+)"/g)).map((m) => parseFloat(m[1]));
      const yMatches = Array.from(finalXml.matchAll(/y="([^"]+)"/g)).map((m) => parseFloat(m[1]));
      const uniqueX = new Set(xMatches);
      const uniqueY = new Set(yMatches);
      const isCollapsed = uniqueX.size <= 2 || uniqueY.size <= 2;
      const isCloudRequest = /microservice|aws|gcp|azure|kubernetes|k8s|docker|kafka|redis|database|vpc|cloud|api gateway|load balancer|backend|architecture/i.test(
        prompt
      );

      if (isCollapsed || isCloudRequest) {
        try {
          const multiRouteCompiled = await recompileXmlWithMultiRoutePrecision(finalXml);
          if (multiRouteCompiled && multiRouteCompiled.rawXml) {
            finalXml = multiRouteCompiled.rawXml;
          } else {
            const elkRes = await applyElkLayoutToXml(finalXml, { algorithm: 'layered' });
            if (elkRes.success && elkRes.xml) {
              finalXml = elkRes.xml;
            }
          }
        } catch (e) {
          console.warn('Precision multi-route layout skipped:', e);
        }
      }
    }

    return {
      textResponse: generateAgentDiagramWalkthrough(prompt, finalXml, result.textResponse),
      xml: finalXml
    };
  } catch (err: any) {
    const msg = err.message || '';
    if (
      msg.includes('API Key is missing') ||
      msg.includes('401') ||
      msg.includes('Unauthorized') ||
      msg.includes('Invalid API Key') ||
      msg.includes('API key not valid') ||
      msg.includes('No model is currently loaded') ||
      msg.includes('Could not reach LM Studio') ||
      msg.includes('Could not reach Ollama')
    ) {
      throw err;
    }

    if (
      msg.includes('429') ||
      msg.toLowerCase().includes('rate limit') ||
      msg.toLowerCase().includes('rate_limit') ||
      msg.toLowerCase().includes('tpm') ||
      msg.toLowerCase().includes('quota')
    ) {
      throw new Error(
        `API Rate Limit reached (HTTP 429) for ${activeConfig.model || 'the selected model'}. Please wait a few moments or switch to a high-rate-limit model (such as Llama 3.1 8B Instant on Groq with 30,000 TPM limit) in Settings.`
      );
    }

    throw err;
  }
}

async function callOpenAICompatibleApi(
  prompt: string,
  history: ChatMessage[],
  config: LLMConfig,
  systemPrompt: string,
  triedModels: Set<string> = new Set()
): Promise<{ textResponse: string; xml: string | null }> {
  let url = config.baseUrl.trim();
  if (config.provider === 'groq' || url.includes('groq.com')) {
    url = 'https://api.groq.com/openai/v1/chat/completions';
  } else if (!url.endsWith('/chat/completions')) {
    url = url.replace(/\/+$/, '');
    url = `${url}/chat/completions`;
  }

  const isOpenRouter = config.provider === 'openrouter' || url.includes('openrouter.ai');
  const isGroq = config.provider === 'groq' || url.includes('groq.com');

  let targetModel = config.model;
  if (isGroq) {
    const isDecommissioned =
      !targetModel ||
      targetModel.includes('/') ||
      targetModel === 'llama3-8b-8192' ||
      targetModel === 'llama3-70b-8192' ||
      targetModel.startsWith('groq/compound') ||
      targetModel === 'mixtral-8x7b-32768';
    if (isDecommissioned) {
      targetModel = 'llama-3.3-70b-versatile';
    }
  } else {
    targetModel = targetModel || (isOpenRouter ? 'openrouter/free' : 'gpt-oss-20b');
  }
  triedModels.add(targetModel);

  const messages = [
    { role: 'system', content: systemPrompt },
    ...sanitizeHistoryForPrompt(history),
    { role: 'user', content: prompt }
  ];

  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };

  if (config.apiKey) {
    headers['Authorization'] = `Bearer ${config.apiKey.trim()}`;
  }

  if (isOpenRouter) {
    headers['HTTP-Referer'] = 'https://diagram-prompt-to-draw.vercel.app';
    headers['X-Title'] = 'Diagram AI';
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120000);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: targetModel,
        messages,
        temperature: config.temperature ?? 0.1,
        max_tokens: 8192
      })
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      if (response.status === 401) {
        throw new Error('Invalid API Key (401 Unauthorized). Please check your API key in Settings.');
      }

      if (response.status === 402 && isOpenRouter) {
        const freeFallback = OPENROUTER_FALLBACK_MODELS.find((m) => !triedModels.has(m));
        if (freeFallback) {
          console.warn(`Paid model ${targetModel} returned 402. Cascading to free fallback: ${freeFallback}...`);
          return await callOpenAICompatibleApi(prompt, history, { ...config, model: freeFallback }, systemPrompt, triedModels);
        }
      }

      // 413 = Payload Too Large → strip XML context from systemPrompt to shrink payload, then cascade
      const trimmedSystemPrompt = response.status === 413
        ? systemPrompt.replace(/\n\nCURRENT EXISTING DIAGRAM XML[\s\S]*$/i, '').trim()
        : systemPrompt;

      if ((response.status === 429 || response.status === 413 || response.status === 400 || response.status === 403 || response.status === 404 || response.status === 503) && isOpenRouter) {
        const nextModel = OPENROUTER_FALLBACK_MODELS.find((m) => !triedModels.has(m));
        if (nextModel) {
          console.warn(`Model ${targetModel} returned HTTP ${response.status} on OpenRouter. Auto-switching to: ${nextModel}...`);
          return await callOpenAICompatibleApi(prompt, history, { ...config, model: nextModel }, trimmedSystemPrompt, triedModels);
        }
      }

      if ((response.status === 429 || response.status === 413 || response.status === 400 || response.status === 403 || response.status === 404 || response.status === 503) && isGroq) {
        const nextModel = GROQ_FALLBACK_MODELS.find((m) => !triedModels.has(m));
        if (nextModel) {
          console.warn(`Model ${targetModel} returned HTTP ${response.status} on Groq. Auto-switching to: ${nextModel}...`);
          return await callOpenAICompatibleApi(prompt, history, { ...config, model: nextModel }, trimmedSystemPrompt, triedModels);
        }
      }

      const errText = await response.text();
      let parsedMsg = errText;
      try {
        const parsed = JSON.parse(errText);
        if (parsed?.error?.message) {
          parsedMsg = parsed.error.message;
        }
      } catch {}

      if (parsedMsg.toLowerCase().includes('no models loaded') || parsedMsg.toLowerCase().includes('no model loaded')) {
        throw new Error('LM Studio server is running, but no model is loaded into memory. Please load a model from the top dropdown in LM Studio.');
      }

      if (isGroq || isOpenRouter) {
        const providerName = isGroq ? 'Groq' : 'OpenRouter';
        throw new Error(
          `All available models on ${providerName} were tried and returned errors (HTTP ${response.status}). ` +
          `Please check your API key in Settings or try again shortly.`
        );
      }

      throw new Error(`Server returned HTTP ${response.status}: ${parsedMsg || response.statusText}`);
    }

    const data = await response.json();
    if (data.error) {
      if (data.error.message?.toLowerCase().includes('no models loaded')) {
        throw new Error('LM Studio server is running, but no model is loaded into memory. Please load a model from the top dropdown in LM Studio.');
      }
      throw new Error(data.error.message || 'LLM error');
    }

    const msg = data.choices?.[0]?.message;
    const pieces: string[] = [];
    if (msg?.content) pieces.push(msg.content);
    if (msg?.reasoning) pieces.push(msg.reasoning);
    if (msg?.reasoning_content) pieces.push(msg.reasoning_content);
    if (data.choices?.[0]?.text) pieces.push(data.choices[0].text);

    if (Array.isArray(data.choices) && data.choices.length > 1) {
      data.choices.slice(1).forEach((c: any) => {
        if (c.message?.content) pieces.push(c.message.content);
        if (c.message?.reasoning) pieces.push(c.message.reasoning);
      });
    }

    const content = pieces.filter(Boolean).join('\n\n');
    let xml = extractXmlFromResponse(content);
    if (!xml && msg?.content) xml = extractXmlFromResponse(msg.content);
    if (!xml && msg?.reasoning) xml = extractXmlFromResponse(msg.reasoning);
    if (!xml && msg?.reasoning_content) xml = extractXmlFromResponse(msg.reasoning_content);

    // If model didn't output valid XML on OpenRouter or Groq, try next fallback model
    if (!xml && (isOpenRouter || isGroq)) {
      const fallbackList = isGroq ? GROQ_FALLBACK_MODELS : OPENROUTER_FALLBACK_MODELS;
      const nextModel = fallbackList.find((m) => !triedModels.has(m));
      if (nextModel) {
        console.warn(`Model ${targetModel} did not output valid XML. Cascading to fallback model: ${nextModel}...`);
        return await callOpenAICompatibleApi(prompt, history, { ...config, model: nextModel }, systemPrompt, triedModels);
      }
    }

    return {
      textResponse: msg?.content || content || 'Diagram planning complete.',
      xml
    };
  } catch (error: any) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      if (isOpenRouter) {
        const nextModel = OPENROUTER_FALLBACK_MODELS.find((m) => !triedModels.has(m));
        if (nextModel) {
          console.warn(`Model ${targetModel} timed out. Trying fallback model: ${nextModel}...`);
          return await callOpenAICompatibleApi(prompt, history, { ...config, model: nextModel }, systemPrompt, triedModels);
        }
      }
      throw new Error('Generation timed out. Server or model took too long to respond.');
    }
    throw error;
  }
}

function formatGeminiContents(
  prompt: string,
  history: ChatMessage[]
): Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> {
  const sanitizedHistory = sanitizeHistoryForPrompt(history);
  const sanitized: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  for (const m of sanitizedHistory) {
    const role: 'user' | 'model' = m.role === 'assistant' ? 'model' : 'user';
    // Gemini strictly requires the FIRST turn to be 'user'
    if (sanitized.length === 0 && role !== 'user') {
      continue;
    }
    // Gemini strictly forbids consecutive turns of the same role
    if (sanitized.length > 0 && sanitized[sanitized.length - 1].role === role) {
      sanitized[sanitized.length - 1].parts[0].text += `\n\n${m.content}`;
    } else {
      sanitized.push({
        role,
        parts: [{ text: m.content }]
      });
    }
  }

  // Add the current user prompt
  if (sanitized.length > 0 && sanitized[sanitized.length - 1].role === 'user') {
    sanitized[sanitized.length - 1].parts[0].text += `\n\n${prompt}`;
  } else {
    sanitized.push({
      role: 'user',
      parts: [{ text: prompt }]
    });
  }

  return sanitized;
}

async function callGeminiApi(
  prompt: string,
  history: ChatMessage[],
  config: LLMConfig,
  systemPrompt: string
): Promise<{ textResponse: string; xml: string | null }> {
  let model = (config.model || 'gemini-2.5-flash').trim().replace(/^models\//, '');
  // Auto-migrate retired or outdated model identifiers
  if (
    model === 'gemini-1.5-flash' ||
    model === 'gemini-2.0-flash' ||
    model === 'gemini-1.5-pro' ||
    model === 'gemini-1.0-pro'
  ) {
    model = 'gemini-2.5-flash';
  }

  const apiKey = config.apiKey.trim();
  if (!apiKey) {
    throw new Error('Gemini API Key is missing. Please enter your API key in Settings.');
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const contents = formatGeminiContents(prompt, history);

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: systemPrompt }]
      },
      contents,
      generationConfig: {
        temperature: config.temperature ?? 0.2,
        maxOutputTokens: 8192
      }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    let msg = `Gemini API Error (${response.status}): ${errText}`;
    try {
      const parsed = JSON.parse(errText);
      if (parsed?.error?.message) {
        msg = `Gemini Error (${response.status}): ${parsed.error.message}`;
      }
    } catch {}
    throw new Error(msg);
  }

  const data = await response.json();
  const content = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const xml = extractXmlFromResponse(content);

  return {
    textResponse: content,
    xml
  };
}

async function callAnthropicApi(
  prompt: string,
  history: ChatMessage[],
  config: LLMConfig,
  systemPrompt: string
): Promise<{ textResponse: string; xml: string | null }> {
  const apiKey = config.apiKey.trim();
  if (!apiKey) {
    throw new Error('Anthropic API Key is missing.');
  }

  const url = 'https://api.anthropic.com/v1/messages';
  const messages = [
    ...sanitizeHistoryForPrompt(history),
    { role: 'user', content: prompt }
  ];

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'dangerously-allow-browser': 'true'
    },
    body: JSON.stringify({
      model: config.model || 'claude-3-5-sonnet-20241022',
      max_tokens: 8192,
      system: systemPrompt,
      messages
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Anthropic API Error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const content = data.content?.[0]?.text || '';
  const xml = extractXmlFromResponse(content);

  return {
    textResponse: content,
    xml
  };
}

export async function testLLMConnection(config: LLMConfig): Promise<{ success: boolean; message: string }> {
  if (config.provider === 'mock') {
    return { success: true, message: 'Demo Mode is active. Ready to use!' };
  }

  if (config.provider === 'openrouter' || config.provider === 'lmstudio' || config.provider === 'ollama' || config.provider === 'openai' || config.provider === 'groq') {
    let url = config.baseUrl.trim();
    if (config.provider === 'groq' || url.includes('groq.com')) {
      url = 'https://api.groq.com/openai/v1/chat/completions';
    } else if (!url.endsWith('/chat/completions')) {
      url = url.replace(/\/+$/, '') + '/chat/completions';
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (config.apiKey) headers['Authorization'] = `Bearer ${config.apiKey.trim()}`;
    if (config.provider === 'openrouter' || url.includes('openrouter.ai')) {
      headers['HTTP-Referer'] = 'https://diagram-prompt-to-draw.vercel.app';
      headers['X-Title'] = 'Diagram AI';
    }

    const effectiveModel =
      config.provider === 'groq'
        ? (config.model && !config.model.includes('/') ? config.model : 'llama-3.3-70b-versatile')
        : (config.model || (config.provider === 'openrouter' ? 'openrouter/free' : 'gpt-oss-20b'));

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model: effectiveModel,
          messages: [{ role: 'user', content: 'Ping' }],
          max_tokens: 5
        })
      });

      clearTimeout(timeout);

      if (res.ok) {
        const data = await res.json();
        if (data.error) {
          const msg = data.error.message || '';
          if (msg.toLowerCase().includes('no models loaded') || msg.toLowerCase().includes('no model loaded')) {
            return {
              success: false,
              message: `Server is active on port 1234, but NO model is loaded into memory! Please open LM Studio and load "${effectiveModel}" from the top dropdown bar.`
            };
          }
          return { success: false, message: msg };
        }
        return {
          success: true,
          message: `Connected successfully to ${config.provider.toUpperCase()}! Model "${effectiveModel}" is active and ready.`
        };
      } else {
        const errText = await res.text();
        let parsed = errText;
        try {
          const j = JSON.parse(errText);
          if (j?.error?.message) parsed = j.error.message;
        } catch {}

        if (parsed.toLowerCase().includes('no models loaded') || parsed.toLowerCase().includes('no model loaded')) {
          return {
            success: false,
            message: `Server is active on port 1234, but NO model is loaded into memory! Please open LM Studio and load "${effectiveModel}" from the top dropdown bar.`
          };
        }

        if (res.status === 401) {
          return {
            success: false,
            message: `Invalid API Key (401 Unauthorized). Please verify your ${config.provider.toUpperCase()} API key.`
          };
        }

        if (res.status === 402) {
          return {
            success: false,
            message: `Insufficient credits (402 Payment Required) for "${effectiveModel}". Try switching to "openrouter/free" or "llama-3.3-70b-versatile".`
          };
        }

        if (res.status === 429) {
          return {
            success: false,
            message: `Rate limit on "${effectiveModel}" (429 Too Many Requests). Please wait a few seconds or try another free model.`
          };
        }

        return {
          success: false,
          message: `${config.provider.toUpperCase()} error (HTTP ${res.status}): ${parsed}`
        };
      }
    } catch (err: any) {
      clearTimeout(timeout);
      if (err.name === 'AbortError') {
        return {
          success: false,
          message: 'Connection timed out. Server is not responding.'
        };
      }
      if (config.provider === 'lmstudio' || config.provider === 'ollama') {
        return {
          success: false,
          message: `Cannot reach local server at ${config.baseUrl}. Please verify that LM Studio / Ollama is running with the local server turned ON.`
        };
      }
      return {
        success: false,
        message: `Cannot reach ${config.provider.toUpperCase()} at ${config.baseUrl}: ${err.message || 'Check your internet connection and API key.'}`
      };
    }
  }

  try {
    const result = await generateDiagramXml('Ping test', [], config);
    return {
      success: true,
      message: result.xml ? 'Connection verified! LLM server is responding.' : 'Connected to server.'
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || 'Failed to connect to LLM endpoint.'
    };
  }
}
