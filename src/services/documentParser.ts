/**
 * documentParser.ts
 * Client-side text extraction from PDF, DOCX, TXT, and MD files.
 * Uses pdf.js (from CDN) for PDF and mammoth.js (from CDN) for DOCX.
 * No server required.
 */

export type SupportedDocType = 'pdf' | 'docx' | 'txt' | 'md' | 'unknown';

export interface ParsedDocument {
  text: string;
  fileName: string;
  fileType: SupportedDocType;
  pageCount?: number;
  wordCount: number;
  error?: string;
}

export type DiagramIntent =
  | 'flowchart'
  | 'mindmap'
  | 'process'
  | 'summary'
  | 'erd'
  | 'sequence';

export const DIAGRAM_INTENT_LABELS: Record<DiagramIntent, string> = {
  flowchart: 'Flowchart — step-by-step process',
  mindmap: 'Mind Map — key topics & branches',
  process: 'Process Map — swimlane workflow',
  summary: 'Summary Diagram — overview boxes',
  erd: 'Entity Diagram — relationships & entities',
  sequence: 'Sequence Diagram — interactions over time',
};

export function getDocType(file: File): SupportedDocType {
  const name = file.name.toLowerCase();
  if (name.endsWith('.pdf')) return 'pdf';
  if (name.endsWith('.docx')) return 'docx';
  if (name.endsWith('.txt')) return 'txt';
  if (name.endsWith('.md') || name.endsWith('.markdown')) return 'md';
  return 'unknown';
}

// ── PDF extraction via pdf.js loaded dynamically from CDN ──────────────
async function loadPdfJs(): Promise<any> {
  const w = window as any;
  if (w.pdfjsLib) return w.pdfjsLib;

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    script.onload = () => {
      const lib = (window as any).pdfjsLib;
      if (lib) {
        lib.GlobalWorkerOptions.workerSrc =
          'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        resolve(lib);
      } else {
        reject(new Error('pdf.js failed to load'));
      }
    };
    script.onerror = () => reject(new Error('Failed to load pdf.js from CDN'));
    document.head.appendChild(script);
  });
}

async function extractPdfText(file: File): Promise<{ text: string; pageCount: number }> {
  const pdfjsLib = await loadPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pageCount = pdf.numPages;

  const pageTexts: string[] = [];
  const maxPages = Math.min(pageCount, 30); // cap at 30 pages to avoid token overload

  for (let i = 1; i <= maxPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item: any) => item.str)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (pageText) pageTexts.push(`[Page ${i}]\n${pageText}`);
  }

  return { text: pageTexts.join('\n\n'), pageCount };
}

// ── DOCX extraction via mammoth.js loaded dynamically from CDN ─────────
async function loadMammoth(): Promise<any> {
  const w = window as any;
  if (w.mammoth) return w.mammoth;

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js';
    script.onload = () => {
      const lib = (window as any).mammoth;
      if (lib) resolve(lib);
      else reject(new Error('mammoth.js failed to load'));
    };
    script.onerror = () => reject(new Error('Failed to load mammoth.js from CDN'));
    document.head.appendChild(script);
  });
}

async function extractDocxText(file: File): Promise<string> {
  const mammoth = await loadMammoth();
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value || '';
}

// ── Plain text / Markdown ──────────────────────────────────────────────
function extractPlainText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve((e.target?.result as string) || '');
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

// ── Public API ─────────────────────────────────────────────────────────
export async function parseDocument(file: File): Promise<ParsedDocument> {
  const fileType = getDocType(file);
  const fileName = file.name;

  if (fileType === 'unknown') {
    return {
      text: '',
      fileName,
      fileType,
      wordCount: 0,
      error: 'Unsupported file type. Please upload a PDF, DOCX, TXT, or MD file.',
    };
  }

  try {
    let text = '';
    let pageCount: number | undefined;

    if (fileType === 'pdf') {
      const result = await extractPdfText(file);
      text = result.text;
      pageCount = result.pageCount;
    } else if (fileType === 'docx') {
      text = await extractDocxText(file);
    } else {
      text = await extractPlainText(file);
    }

    // Trim to ~12000 chars to keep within LLM context limits
    const trimmed = text.trim().slice(0, 12000);
    const wordCount = trimmed.split(/\s+/).filter(Boolean).length;

    return { text: trimmed, fileName, fileType, pageCount, wordCount };
  } catch (err: any) {
    return {
      text: '',
      fileName,
      fileType,
      wordCount: 0,
      error: err.message || 'Failed to extract text from file.',
    };
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
