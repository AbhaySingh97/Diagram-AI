import katex from 'katex';
import 'katex/dist/katex.min.css';

/**
 * Renders inline/display math expressions inside a string using KaTeX.
 * Replaces $...$ or $$...$$ with rendered HTML.
 */
export function renderMathInText(text: string): string {
  if (!text) return '';

  // Display math: $$...$$
  let result = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, math) => {
    try {
      return katex.renderToString(math.trim(), {
        displayMode: true,
        throwOnError: false
      });
    } catch {
      return `$$${math}$$`;
    }
  });

  // Inline math: $...$ (ignoring escaped \$)
  result = result.replace(/(?<!\\)\$([^\$\n]+?)\$/g, (_, math) => {
    try {
      return katex.renderToString(math.trim(), {
        displayMode: false,
        throwOnError: false
      });
    } catch {
      return `$${math}$`;
    }
  });

  return result;
}

/**
 * Renders standalone math expression to KaTeX HTML string.
 */
export function renderFormulaToHtml(formula: string, displayMode = false): string {
  try {
    return katex.renderToString(formula, {
      displayMode,
      throwOnError: false
    });
  } catch (err) {
    return `<span class="katex-error">${formula}</span>`;
  }
}
