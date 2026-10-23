import { Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { layoutArchitectureGraph, convertAstToDrawioXml, ArchitectureGraphAST } from './architectureCompilerService';

const prisma = new PrismaClient();

export interface AiGenerationOptions {
  userId: string;
  prompt: string;
  provider?: string;
  model?: string;
  apiKey?: string | null;
  sessionId?: string;
  stream?: boolean;
}

export interface AiGenerationResponse {
  success: boolean;
  provider: string;
  model: string;
  xml: string;
  ast?: ArchitectureGraphAST;
  tokensUsed: number;
  explanation: string;
}

const SYSTEM_ARCHITECTURE_PROMPT = `
You are the world's foremost Enterprise Cloud & Software Systems Architect.
Your task is to design production-grade, highly-available, resilient, and secure system architectures.

When given an architecture prompt, generate a valid JSON AST representing the components, network boundaries, and communication routes.
Your JSON must strictly adhere to this schema:
{
  "title": "System Architecture Title",
  "boundaries": [
    { "id": "boundary-id", "label": "VPC / Internet / Private Subnet", "type": "vpc" | "internet" | "subnet" | "dmz" | "kubernetes_cluster", "childrenIds": ["node-1", "node-2"] }
  ],
  "nodes": [
    { "id": "node-1", "label": "API Gateway", "category": "gateway" | "client" | "service" | "database" | "cache" | "queue" | "storage" | "security", "technology": "Kong / AWS ALB" }
  ],
  "edges": [
    { "id": "edge-1", "source": "node-1", "target": "node-2", "label": "gRPC / HTTPS", "protocol": "HTTPS", "isEncrypted": true, "isBidirectional": false }
  ],
  "explanation": "Detailed architectural rationale explaining data flow, SPOF prevention, and scaling strategy."
}

Ensure high density, correct tier separation (Client -> Gateway -> Microservices -> Cache/DB/Queue), and realistic technology choices.
Output ONLY raw valid JSON inside \`\`\`json markdown blocks or as direct JSON.
`;

/**
 * Enterprise Multi-Provider AI Orchestration Service
 */
export class AiOrchestrationService {
  /**
   * Non-streaming architecture generation with AST compilation & layout
   */
  public static async generate(options: AiGenerationOptions): Promise<AiGenerationResponse> {
    const provider = (options.provider || 'groq').toLowerCase();
    const model = options.model || this.getDefaultModel(provider);

    // Call external LLM provider
    const rawAiOutput = await this.callProviderLlm({
      provider,
      model,
      apiKey: options.apiKey,
      prompt: options.prompt,
      systemPrompt: SYSTEM_ARCHITECTURE_PROMPT
    });

    // Parse AST or XML from LLM output
    const { ast, xml, explanation } = await this.extractAndCompileAst(rawAiOutput, options.prompt);

    const estimatedTokens = Math.round((options.prompt.length + rawAiOutput.length) / 4);

    // Persist Usage Record in DB
    await this.recordUsage(options.userId, provider, 'generation', estimatedTokens);

    // If sessionId provided, persist AiMessage
    if (options.sessionId) {
      await prisma.aiMessage.create({
        data: {
          sessionId: options.sessionId,
          role: 'assistant',
          content: explanation,
          xmlSnippet: xml,
          astSnippet: JSON.stringify(ast),
          tokensUsed: estimatedTokens
        }
      });
    }

    return {
      success: true,
      provider,
      model,
      xml,
      ast,
      tokensUsed: estimatedTokens,
      explanation
    };
  }

  /**
   * Real-time Server-Sent Events (SSE) Streaming Generator
   */
  public static async streamToClient(options: AiGenerationOptions, res: Response): Promise<void> {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const provider = (options.provider || 'groq').toLowerCase();
    const model = options.model || this.getDefaultModel(provider);

    res.write(`data: ${JSON.stringify({ type: 'init', provider, model })}\n\n`);

    try {
      res.write(`data: ${JSON.stringify({ type: 'progress', message: 'Analyzing architectural requirements and scaling invariants...' })}\n\n`);

      // Call LLM
      const rawAiOutput = await this.callProviderLlm({
        provider,
        model,
        apiKey: options.apiKey,
        prompt: options.prompt,
        systemPrompt: SYSTEM_ARCHITECTURE_PROMPT
      });

      res.write(`data: ${JSON.stringify({ type: 'progress', message: 'Synthesizing graph topology and computing orthogonal Manhattan routes...' })}\n\n`);

      const { ast, xml, explanation } = await this.extractAndCompileAst(rawAiOutput, options.prompt);

      const estimatedTokens = Math.round((options.prompt.length + rawAiOutput.length) / 4);
      await this.recordUsage(options.userId, provider, 'generation', estimatedTokens);

      res.write(`data: ${JSON.stringify({
        type: 'complete',
        xml,
        ast,
        explanation,
        tokensUsed: estimatedTokens
      })}\n\n`);

      res.end();
    } catch (err: any) {
      console.error('[AiOrchestrator] Stream error:', err);
      res.write(`data: ${JSON.stringify({ type: 'error', message: err.message || 'AI generation encountered a stream interruption.' })}\n\n`);
      res.end();
    }
  }

  /**
   * Provider Dispatcher (Groq, OpenAI, Anthropic, Gemini, OpenRouter, Local Ollama)
   */
  private static async callProviderLlm(params: {
    provider: string;
    model: string;
    apiKey?: string | null;
    prompt: string;
    systemPrompt: string;
  }): Promise<string> {
    const { provider, model, apiKey, prompt, systemPrompt } = params;

    // 1. Groq
    if (provider === 'groq') {
      const key = apiKey || process.env.GROQ_API_KEY;
      if (!key) throw new Error('Groq API Key is not configured.');

      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`
        },
        body: JSON.stringify({
          model: model || 'llama-3.3-70b-versatile',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: prompt }
          ],
          temperature: 0.2,
          max_tokens: 4096
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Groq API error (${response.status}): ${errText}`);
      }

      const json = await response.json();
      return json.choices?.[0]?.message?.content || '';
    }

    // 2. OpenAI
    if (provider === 'openai') {
      const key = apiKey || process.env.OPENAI_API_KEY;
      if (!key) throw new Error('OpenAI API Key is not configured.');

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`
        },
        body: JSON.stringify({
          model: model || 'gpt-4o',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: prompt }
          ],
          temperature: 0.2
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`OpenAI API error (${response.status}): ${errText}`);
      }

      const json = await response.json();
      return json.choices?.[0]?.message?.content || '';
    }

    // 3. Google Gemini
    if (provider === 'google' || provider === 'gemini') {
      const key = apiKey || process.env.GEMINI_API_KEY;
      if (!key) throw new Error('Gemini API Key is not configured.');

      const geminiModel = model.includes('gemini') ? model : 'gemini-1.5-pro';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${key}`;

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 4096 }
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Gemini API error (${response.status}): ${errText}`);
      }

      const json = await response.json();
      return json.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }

    // 4. OpenRouter
    if (provider === 'openrouter') {
      const key = apiKey || process.env.OPENROUTER_API_KEY;
      if (!key) throw new Error('OpenRouter API Key is not configured.');

      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`,
          'HTTP-Referer': 'https://diagram-ai.internal',
          'X-Title': 'Diagram AI Enterprise Engine'
        },
        body: JSON.stringify({
          model: model || 'meta-llama/llama-3.3-70b-instruct',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: prompt }
          ]
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`OpenRouter API error (${response.status}): ${errText}`);
      }

      const json = await response.json();
      return json.choices?.[0]?.message?.content || '';
    }

    // 5. Local Ollama Fallback
    if (provider === 'ollama') {
      const ollamaHost = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
      const response = await fetch(`${ollamaHost}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: model || 'llama3:latest',
          system: systemPrompt,
          prompt,
          stream: false
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Ollama API error (${response.status}): ${errText}`);
      }

      const json = await response.json();
      return json.response || '';
    }

    throw new Error(`Unsupported AI Provider: ${provider}`);
  }

  /**
   * Parses LLM Output: Extracts JSON AST, invokes ELK layout engine, compiles to Draw.io XML
   */
  private static async extractAndCompileAst(
    rawText: string,
    fallbackPrompt: string
  ): Promise<{ ast: ArchitectureGraphAST; xml: string; explanation: string }> {
    let ast: ArchitectureGraphAST | null = null;
    let explanation = 'Enterprise Architecture generated with automated orthogonal Manhattan routing.';

    // Check for JSON block
    const jsonMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)\s*```/) || rawText.match(/(\{[\s\S]*"nodes"[\s\S]*\})/);

    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[1]);
        if (Array.isArray(parsed.nodes) && parsed.nodes.length > 0) {
          ast = {
            id: 'arch-' + Date.now(),
            title: parsed.title || 'Enterprise Architecture',
            nodes: parsed.nodes,
            edges: parsed.edges || [],
            boundaries: parsed.boundaries || []
          };
          if (parsed.explanation) {
            explanation = parsed.explanation;
          }
        }
      } catch (e) {
        console.warn('[AiOrchestrator] JSON parse failed, falling back:', e);
      }
    }

    // If direct XML was returned by LLM
    if (!ast && rawText.includes('<mxfile')) {
      const xmlMatch = rawText.match(/<mxfile[\s\S]*<\/mxfile>/);
      if (xmlMatch) {
        return {
          ast: { nodes: [], edges: [] },
          xml: xmlMatch[0],
          explanation
        };
      }
    }

    // If no valid JSON or XML found, generate a baseline architecture from prompt
    if (!ast) {
      ast = this.createHeuristicArchitecture(fallbackPrompt);
    }

    // Execute server-side ELK layout
    const layouted = await layoutArchitectureGraph(ast);
    const xml = convertAstToDrawioXml(layouted);

    return {
      ast: layouted,
      xml,
      explanation
    };
  }

  /**
   * Generates a deterministic high-density multi-tier architecture if LLM output fails validation
   */
  private static createHeuristicArchitecture(prompt: string): ArchitectureGraphAST {
    const p = prompt.toLowerCase();
    const nodes: ArchitectureGraphAST['nodes'] = [
      { id: 'node-client', label: 'Web / Mobile Client', category: 'client', technology: 'React / Next.js' },
      { id: 'node-cdn', label: 'CDN / Edge Protection', category: 'security', technology: 'Cloudflare' },
      { id: 'node-gw', label: 'API Gateway', category: 'gateway', technology: 'Kong Gateway' },
      { id: 'node-auth', label: 'Auth & Identity Service', category: 'service', technology: 'Node.js / JWT' },
      { id: 'node-core', label: 'Core Business Service', category: 'service', technology: 'Go / gRPC' },
      { id: 'node-cache', label: 'Distributed Cache', category: 'cache', technology: 'Redis Cluster' },
      { id: 'node-db', label: 'Primary Relational Database', category: 'database', technology: 'PostgreSQL Multi-AZ' },
      { id: 'node-queue', label: 'Async Event Stream', category: 'queue', technology: 'Apache Kafka' },
      { id: 'node-worker', label: 'Background Async Worker', category: 'service', technology: 'Python Worker' }
    ];

    if (p.includes('payment') || p.includes('stripe')) {
      nodes.push({ id: 'node-ext-stripe', label: 'Payment Gateway', category: 'external', technology: 'Stripe API' });
    }

    const edges: ArchitectureGraphAST['edges'] = [
      { id: 'e1', source: 'node-client', target: 'node-cdn', label: 'HTTPS / TLS 1.3', protocol: 'HTTPS', isEncrypted: true },
      { id: 'e2', source: 'node-cdn', target: 'node-gw', label: 'Forward Traffic', protocol: 'HTTPS', isEncrypted: true },
      { id: 'e3', source: 'node-gw', target: 'node-auth', label: 'Verify Token', protocol: 'HTTP/2', isEncrypted: true },
      { id: 'e4', source: 'node-gw', target: 'node-core', label: 'Route Request', protocol: 'gRPC', isEncrypted: true },
      { id: 'e5', source: 'node-core', target: 'node-cache', label: 'L2 Read Cache', protocol: 'TCP', isEncrypted: true },
      { id: 'e6', source: 'node-core', target: 'node-db', label: 'SQL Read/Write', protocol: 'PostgreSQL', isEncrypted: true },
      { id: 'e7', source: 'node-core', target: 'node-queue', label: 'Publish Event', protocol: 'Kafka', isEncrypted: true },
      { id: 'e8', source: 'node-queue', target: 'node-worker', label: 'Consume Event', protocol: 'Kafka', isEncrypted: true },
      { id: 'e9', source: 'node-worker', target: 'node-db', label: 'Batch Write', protocol: 'PostgreSQL', isEncrypted: true }
    ];

    const boundaries: ArchitectureGraphAST['boundaries'] = [
      {
        id: 'vpc-main',
        label: 'Production AWS VPC (10.0.0.0/16)',
        type: 'vpc',
        childrenIds: ['node-gw', 'node-auth', 'node-core', 'node-cache', 'node-db', 'node-queue', 'node-worker']
      }
    ];

    return {
      title: 'Resilient Microservices Architecture',
      nodes,
      edges,
      boundaries
    };
  }

  private static async recordUsage(userId: string, provider: string, feature: string, tokens: number): Promise<void> {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    try {
      await prisma.usageRecord.create({
        data: {
          userId,
          provider,
          feature,
          requestCount: 1,
          tokensUsed: tokens,
          periodStart: startOfMonth,
          periodEnd: endOfMonth
        }
      });
    } catch (e) {
      console.error('[AiOrchestrator] Usage recording failed:', e);
    }
  }

  private static getDefaultModel(provider: string): string {
    switch (provider) {
      case 'groq': return 'llama-3.3-70b-versatile';
      case 'openai': return 'gpt-4o';
      case 'google':
      case 'gemini': return 'gemini-1.5-pro';
      case 'openrouter': return 'meta-llama/llama-3.3-70b-instruct';
      case 'ollama': return 'llama3:latest';
      default: return 'llama-3.3-70b-versatile';
    }
  }
}
