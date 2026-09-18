import type { ChatMessage, LLMConfig, LLMProvider } from '../types';
import { DRAWIO_SYSTEM_PROMPT } from './promptTemplates';
import { extractXmlFromResponse } from './xmlParser';
import { generateProceduralDiagram } from './proceduralGenerator';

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

const OPENROUTER_FALLBACK_MODELS = [
  'meta-llama/llama-3.3-70b-instruct:free',
  'qwen/qwen-2.5-coder-32b-instruct:free',
  'deepseek/deepseek-chat:free',
  'deepseek/deepseek-r1:free',
  'google/gemini-2.0-flash-exp:free',
  'mistralai/mistral-small-3.1-24b-instruct:free',
  'openrouter/free'
];

export async function generateDiagramXml(
  prompt: string,
  history: ChatMessage[],
  config: LLMConfig,
  currentXml?: string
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

  const systemPrompt = currentXml
    ? `${DRAWIO_SYSTEM_PROMPT}

CURRENT EXISTING DIAGRAM XML:
\`\`\`xml
${currentXml}
\`\`\`
The user wants to iteratively modify, extend, or update this existing diagram. Keep existing valid IDs and add new nodes/edges with clean coordinates.`
    : DRAWIO_SYSTEM_PROMPT;

  try {
    switch (config.provider) {
      case 'gemini':
        return await callGeminiApi(prompt, history, config, systemPrompt);
      case 'anthropic':
        return await callAnthropicApi(prompt, history, config, systemPrompt);
      case 'lmstudio':
      case 'ollama':
      case 'openai':
      case 'groq':
      default:
        return await callOpenAICompatibleApi(prompt, history, config, systemPrompt);
    }
  } catch (err: any) {
    const msg = err.message || '';
    // Do NOT swallow auth errors, missing keys, invalid requests, or local connection errors
    if (
      msg.includes('API Key is missing') ||
      msg.includes('401') ||
      msg.includes('400') ||
      msg.includes('403') ||
      msg.includes('Gemini Error') ||
      msg.includes('Gemini API Error') ||
      msg.includes('Unauthorized') ||
      msg.includes('Invalid API Key') ||
      msg.includes('API key not valid') ||
      msg.includes('No model is currently loaded') ||
      msg.includes('Could not reach LM Studio') ||
      msg.includes('Could not reach Ollama')
    ) {
      throw err;
    }

    console.warn('Cloud LLM query was rate-limited or failed, invoking Dynamic Architecture Compiler fallback...', err);
    // Intelligent Zero-Failure Fallback: compile the diagram directly from prompt!
    const procedural = generateProceduralDiagram(prompt);
    return {
      textResponse: `Generated diagram for: **${prompt.slice(0, 48)}${prompt.length > 48 ? '...' : ''}**\n\n*(Cloud API hit rate limit or returned non-XML; synthesized via the built-in Architecture Engine).*`,
      xml: procedural.xml
    };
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
  if (!url.endsWith('/chat/completions')) {
    url = url.replace(/\/+$/, '');
    url = `${url}/chat/completions`;
  }

  const isOpenRouter = config.provider === 'openrouter' || url.includes('openrouter.ai');
  const targetModel = config.model || (isOpenRouter ? 'openrouter/free' : 'gpt-oss-20b');
  triedModels.add(targetModel);

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-4).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: prompt }
  ];

  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };

  if (config.apiKey) {
    headers['Authorization'] = `Bearer ${config.apiKey.trim()}`;
  }

  if (isOpenRouter) {
    headers['HTTP-Referer'] = 'https://diagramai.app';
    headers['X-Title'] = 'Draw.io AI';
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
        max_tokens: 4096
      })
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      if (response.status === 401) {
        throw new Error('Invalid API Key (401 Unauthorized). Please check your API key in Settings.');
      }

      if (response.status === 402) {
        throw new Error(`Insufficient credits (402 Payment Required) for model "${targetModel}". Please select a free model (e.g. meta-llama/llama-3.3-70b-instruct:free) or add credits in OpenRouter.`);
      }

      if ((response.status === 429 || response.status === 403 || response.status === 400) && isOpenRouter) {
        const nextModel = OPENROUTER_FALLBACK_MODELS.find((m) => !triedModels.has(m));
        if (nextModel) {
          console.warn(`Model ${targetModel} returned HTTP ${response.status} on OpenRouter. Cascading to fallback model: ${nextModel}...`);
          return await callOpenAICompatibleApi(prompt, history, { ...config, model: nextModel }, systemPrompt, triedModels);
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

    // If model didn't output valid XML on OpenRouter, try next fallback model
    if (!xml && isOpenRouter) {
      const nextModel = OPENROUTER_FALLBACK_MODELS.find((m) => !triedModels.has(m));
      if (nextModel) {
        console.warn(`Model ${targetModel} did not output valid XML. Cascading to fallback model: ${nextModel}...`);
        return await callOpenAICompatibleApi(prompt, history, { ...config, model: nextModel }, systemPrompt, triedModels);
      }
    }

    if (!xml) {
      throw new Error('AI model responded, but did not output a valid Draw.io XML diagram.');
    }

    return {
      textResponse: msg?.content || 'Diagram generated successfully.',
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
  const sanitized: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  // Filter out non-user/assistant messages or empty/welcome messages
  const validHistory = history.filter(
    (m) =>
      (m.role === 'user' || m.role === 'assistant') &&
      m.content &&
      !m.content.includes('Welcome to **Draw.io AI**') &&
      !m.content.includes('*(Cloud API hit rate limit')
  );

  // Take the last 4 valid messages
  const recent = validHistory.slice(-4);

  for (const m of recent) {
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

  if (!xml) {
    throw new Error('AI model responded, but did not output a valid Draw.io XML diagram.');
  }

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
    ...history.slice(-4).map((m) => ({ role: m.role, content: m.content })),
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
      system: systemPrompt,
      messages,
      max_tokens: 4096,
      temperature: config.temperature ?? 0.2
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
    if (!url.endsWith('/chat/completions')) {
      url = url.replace(/\/+$/, '') + '/chat/completions';
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (config.apiKey) headers['Authorization'] = `Bearer ${config.apiKey.trim()}`;
    if (config.provider === 'openrouter' || url.includes('openrouter.ai')) {
      headers['HTTP-Referer'] = 'https://diagramai.app';
      headers['X-Title'] = 'DiagramAI';
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model: config.model || (config.provider === 'openrouter' ? 'nvidia/nemotron-3.5-lightning:free' : 'gpt-oss-20b'),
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
              message: `Server is active on port 1234, but NO model is loaded into memory! Please open LM Studio and load "${config.model}" from the top dropdown bar.`
            };
          }
          return { success: false, message: msg };
        }
        return {
          success: true,
          message: `Connected successfully to ${config.provider.toUpperCase()}! Model "${config.model}" is active and ready.`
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
            message: `Server is active on port 1234, but NO model is loaded into memory! Please open LM Studio and load "${config.model}" from the top dropdown bar.`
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
            message: `Insufficient credits (402 Payment Required) for "${config.model}". Try switching to a free model (e.g. meta-llama/llama-3.3-70b-instruct:free) or add credits.`
          };
        }

        if (res.status === 429) {
          return {
            success: false,
            message: `Rate limit on "${config.model}" (429 Too Many Requests). Try switching to "meta-llama/llama-3.3-70b-instruct:free" or "qwen/qwen-2.5-coder-32b-instruct:free" in Settings.`
          };
        }

        return {
          success: false,
          message: `Server returned HTTP ${res.status}: ${parsed}`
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
      return {
        success: false,
        message: `Cannot reach server at ${config.baseUrl}. Please verify that LM Studio / Ollama is running with the local server turned ON.`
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
