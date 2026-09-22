/**
 * Academic & Research Paper Export Engine
 * 
 * Generates publication-ready LaTeX TikZ code for Overleaf and scientific papers (IEEE, ACM, Springer).
 */

export interface TikzExportOptions {
  theme?: 'ieee' | 'acm' | 'nature' | 'standard';
  scale?: number;
}

/**
 * Extracts nodes, labels, coordinates, and edges from Draw.io XML and compiles into LaTeX TikZ code.
 */
export function exportDiagramToTikz(xml: string, options: TikzExportOptions = {}): string {
  if (!xml || typeof xml !== 'string') return '% No valid diagram XML provided';

  const scale = options.scale || 0.8;
  const nodes: Array<{ id: string; label: string; x: number; y: number; width: number; height: number; shape: string }> = [];
  const edges: Array<{ source: string; target: string; label: string; isDashed: boolean }> = [];

  // Parse XML using DOMParser (or regex fallback)
  if (typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(xml, 'application/xml');
      const cells = Array.from(doc.querySelectorAll('mxCell'));

      cells.forEach((cell) => {
        const id = cell.getAttribute('id') || '';
        if (id === '0' || id === '1') return;

        const isVertex = cell.getAttribute('vertex') === '1';
        const isEdge = cell.getAttribute('edge') === '1';
        const rawValue = cell.getAttribute('value') || '';
        const cleanLabel = rawValue
          .replace(/<[^>]+>/g, ' ')
          .replace(/&nbsp;/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();

        const geom = cell.querySelector('mxGeometry');

        if (isVertex && geom) {
          const x = parseFloat(geom.getAttribute('x') || '0');
          const y = parseFloat(geom.getAttribute('y') || '0');
          const width = parseFloat(geom.getAttribute('width') || '120');
          const height = parseFloat(geom.getAttribute('height') || '60');
          const style = cell.getAttribute('style') || '';
          
          let shape = 'rectangle';
          if (style.includes('shape=cylinder')) shape = 'cylinder';
          else if (style.includes('rhombus')) shape = 'diamond';
          else if (style.includes('rounded=1')) shape = 'rounded rectangle';

          nodes.push({ id, label: cleanLabel || `Node ${id}`, x, y, width, height, shape });
        } else if (isEdge) {
          const source = cell.getAttribute('source') || '';
          const target = cell.getAttribute('target') || '';
          const style = cell.getAttribute('style') || '';
          const isDashed = style.includes('dashed=1');

          if (source && target) {
            edges.push({ source, target, label: cleanLabel, isDashed });
          }
        }
      });
    } catch (err) {
      console.warn('Error parsing XML for TikZ export:', err);
    }
  }

  // Regex fallback if DOMParser is unavailable or returned 0 nodes
  if (nodes.length === 0) {
    const cellRegex = /<mxCell\s+([^>]+?)(?:\/>|>([\s\S]*?)<\/mxCell>)/gi;
    let match: RegExpExecArray | null;

    while ((match = cellRegex.exec(xml)) !== null) {
      const attrs = match[1] || '';
      const body = match[2] || '';

      const idMatch = attrs.match(/\bid=["']([^"']+)["']/i);
      const id = idMatch ? idMatch[1] : '';
      if (id === '0' || id === '1' || !id) continue;

      const isVertex = /\bvertex=["']1["']/i.test(attrs);
      const isEdge = /\bedge=["']1["']/i.test(attrs);

      const valMatch = attrs.match(/\bvalue=["']([^"']*)["']/i);
      const rawValue = valMatch ? valMatch[1] : '';
      const cleanLabel = rawValue
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      const styleMatch = attrs.match(/\bstyle=["']([^"']*)["']/i);
      const style = styleMatch ? styleMatch[1] : '';

      if (isVertex) {
        // Find x, y, width, height from mxGeometry in body or attrs
        const xMatch = (body + attrs).match(/\bx=["']([^"']+)["']/i);
        const yMatch = (body + attrs).match(/\by=["']([^"']+)["']/i);
        const wMatch = (body + attrs).match(/\bwidth=["']([^"']+)["']/i);
        const hMatch = (body + attrs).match(/\bheight=["']([^"']+)["']/i);

        const x = xMatch ? parseFloat(xMatch[1]) : 0;
        const y = yMatch ? parseFloat(yMatch[1]) : 0;
        const width = wMatch ? parseFloat(wMatch[1]) : 120;
        const height = hMatch ? parseFloat(hMatch[1]) : 60;

        let shape = 'rectangle';
        if (style.includes('shape=cylinder')) shape = 'cylinder';
        else if (style.includes('rhombus')) shape = 'diamond';
        else if (style.includes('rounded=1')) shape = 'rounded rectangle';

        nodes.push({ id, label: cleanLabel || `Node ${id}`, x, y, width, height, shape });
      } else if (isEdge) {
        const srcMatch = attrs.match(/\bsource=["']([^"']+)["']/i);
        const tgtMatch = attrs.match(/\btarget=["']([^"']+)["']/i);
        const source = srcMatch ? srcMatch[1] : '';
        const target = tgtMatch ? tgtMatch[1] : '';
        const isDashed = style.includes('dashed=1');

        if (source && target) {
          edges.push({ source, target, label: cleanLabel, isDashed });
        }
      }
    }
  }

  // If no nodes extracted, return starter TikZ structure
  if (nodes.length === 0) {
    return `% LaTeX TikZ Export from Diagram AI
\\documentclass[tikz,border=10pt]{standalone}
\\usepackage{tikz}
\\usetikzlibrary{shapes.geometric, arrows.meta, positioning}

\\begin{document}
\\begin{tikzpicture}[
    node distance=1.5cm,
    block/.style={rectangle, draw=black, thick, fill=white, rounded corners, minimum height=2em, text centered, font=\\small},
    arrow/.style={-{Stealth[scale=1.1]}, thick}
]
    % No geometric nodes detected in diagram
\\end{tikzpicture}
\\end{document}`;
  }

  // Normalize coordinates (convert px to cm on TikZ grid)
  const minX = Math.min(...nodes.map((n) => n.x));
  const minY = Math.min(...nodes.map((n) => n.y));

  const tikzNodes = nodes.map((n) => {
    const tikzX = ((n.x - minX) / 100 * 2.5 * scale).toFixed(2);
    const tikzY = (-((n.y - minY) / 100 * 2.0 * scale)).toFixed(2); // Y inverted in LaTeX
    const tikzW = ((n.width / 100) * 2.0 * scale).toFixed(2);
    const tikzH = ((n.height / 100) * 1.5 * scale).toFixed(2);
    const safeLabel = escapeLatex(n.label);

    let nodeStyle = 'box';
    if (n.shape === 'cylinder') nodeStyle = 'database';
    else if (n.shape === 'diamond') nodeStyle = 'decision';

    return `  \\node[${nodeStyle}, minimum width=${tikzW}cm, minimum height=${tikzH}cm] (${cleanId(n.id)}) at (${tikzX}, ${tikzY}) {${safeLabel}};`;
  });

  const tikzEdges = edges.map((e) => {
    const dashOpt = e.isDashed ? ', dashed' : '';
    const labelCode = e.label ? ` node[midway, above, font=\\scriptsize, text=gray!80!black] {${escapeLatex(e.label)}}` : '';
    return `  \\draw[arrow${dashOpt}] (${cleanId(e.source)}) --${labelCode} (${cleanId(e.target)});`;
  });

  return `% ====================================================================
% Generated by Diagram AI (Publication-Ready TikZ for Overleaf / LaTeX)
% Compatible with IEEE Transactions, ACM SIG, Springer LNCS & Elsevier
% ====================================================================

\\documentclass[tikz,border=10pt]{standalone}
\\usepackage{tikz}
\\usepackage{amsmath, amssymb}
\\usetikzlibrary{shapes.geometric, shapes.symbols, arrows.meta, positioning, calc}

\\begin{document}
\\begin{tikzpicture}[
    scale=1.0,
    every node/.style={transform shape},
    % Academic Style Definitions
    box/.style={
        rectangle, 
        draw=black!85, 
        thick, 
        fill=blue!5!white, 
        rounded corners=3pt, 
        text centered, 
        font=\\small\\sffamily,
        text width=2.6cm,
        inner sep=6pt
    },
    database/.style={
        cylinder, 
        draw=purple!80!black, 
        thick, 
        fill=purple!5!white, 
        shape border rotate=90, 
        aspect=0.25, 
        text centered, 
        font=\\small\\sffamily,
        text width=2.4cm,
        inner sep=4pt
    },
    decision/.style={
        diamond, 
        draw=orange!80!black, 
        thick, 
        fill=orange!5!white, 
        aspect=1.5, 
        text centered, 
        font=\\small\\sffamily,
        inner sep=2pt
    },
    arrow/.style={
        -{Stealth[length=2.5mm, width=1.8mm]}, 
        draw=black!80, 
        thick, 
        rounded corners=4pt
    }
]

  % ─── Nodes ───────────────────────────────────────────────────────────
${tikzNodes.join('\n')}

  % ─── Connectors & Directed Edges ─────────────────────────────────────
${tikzEdges.join('\n')}

\\end{tikzpicture}
\\end{document}`;
}

function cleanId(id: string): string {
  return 'node_' + id.replace(/[^a-zA-Z0-9_]/g, '_');
}

function escapeLatex(text: string): string {
  if (!text) return '';
  return text
    .replace(/\\/g, '\\textbackslash ')
    .replace(/&/g, '\\&')
    .replace(/%/g, '\\%')
    .replace(/\$/g, '\\$')
    .replace(/#/g, '\\#')
    .replace(/_/g, '\\_')
    .replace(/{/g, '\\{')
    .replace(/}/g, '\\}')
    .replace(/~/g, '\\textasciitilde ')
    .replace(/\^/g, '\\textasciicircum ');
}
