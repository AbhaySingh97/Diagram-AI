/**
 * 🎓 Academic & Scientific Paper TikZ Export Engine
 * 
 * Generates publication-grade LaTeX TikZ diagrams with support for:
 * - IEEE Transactions (Monochrome, compact column format)
 * - ACM SIG Conference / Journal style
 * - Nature / Science vector styling (Viridis accents)
 * - Springer LNCS standard
 * - Automatic Mathematical Notation & Big-O conversion
 * - Orthogonal Connectors & Feedback Loops
 */

export interface TikzExportOptions {
  theme?: 'ieee' | 'acm' | 'nature' | 'springer' | 'standard';
  scale?: number;
  includeDocumentWrapper?: boolean;
}

export interface ExtractedTikzNode {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  shape: 'rectangle' | 'rounded rectangle' | 'cylinder' | 'diamond' | 'cloud' | 'actor';
}

export interface ExtractedTikzEdge {
  source: string;
  target: string;
  label: string;
  isDashed: boolean;
  isBackEdge?: boolean;
}

export interface ExtractedTikzContainer {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Extracts nodes, containers, and edges from Draw.io XML and compiles into publication-ready LaTeX TikZ code.
 */
export function exportDiagramToTikz(xml: string, options: TikzExportOptions = {}): string {
  if (!xml || typeof xml !== 'string') return '% No valid diagram XML provided';

  const theme = options.theme || 'standard';
  const scale = options.scale || 0.82;
  const includeWrapper = options.includeDocumentWrapper !== false;

  const nodes: ExtractedTikzNode[] = [];
  const containers: ExtractedTikzContainer[] = [];
  const edges: ExtractedTikzEdge[] = [];

  // Parse XML using DOMParser (browser) or Regex fallback (Node.js/SSR)
  if (typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(xml, 'application/xml');
      const cells = Array.from(doc.querySelectorAll('mxCell'));

      cells.forEach((cell) => {
        const id = cell.getAttribute('id') || '';
        if (id === '0' || id === '1' || !id) return;

        const isVertex = cell.getAttribute('vertex') === '1';
        const isEdge = cell.getAttribute('edge') === '1';
        const rawValue = cell.getAttribute('value') || '';
        const cleanLabel = sanitizeLabel(rawValue);
        const style = cell.getAttribute('style') || '';
        const geom = cell.querySelector('mxGeometry');

        if (isVertex && geom) {
          const x = parseFloat(geom.getAttribute('x') || '0');
          const y = parseFloat(geom.getAttribute('y') || '0');
          const width = parseFloat(geom.getAttribute('width') || '120');
          const height = parseFloat(geom.getAttribute('height') || '60');

          if (style.includes('swimlane')) {
            containers.push({ id, label: cleanLabel || `Container ${id}`, x, y, width, height });
          } else {
            let shape: ExtractedTikzNode['shape'] = 'rectangle';
            if (style.includes('shape=cylinder')) shape = 'cylinder';
            else if (style.includes('rhombus')) shape = 'diamond';
            else if (style.includes('shape=cloud')) shape = 'cloud';
            else if (style.includes('shape=umlActor')) shape = 'actor';
            else if (style.includes('rounded=1')) shape = 'rounded rectangle';

            nodes.push({ id, label: cleanLabel || `Node ${id}`, x, y, width, height, shape });
          }
        } else if (isEdge) {
          const source = cell.getAttribute('source') || '';
          const target = cell.getAttribute('target') || '';
          const isDashed = style.includes('dashed=1');
          const isBackEdge = style.includes('exitY=1') && style.includes('entryY=1');

          if (source && target) {
            edges.push({ source, target, label: cleanLabel, isDashed, isBackEdge });
          }
        }
      });
    } catch (err) {
      console.warn('Error in DOMParser for TikZ export:', err);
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
      const cleanLabel = sanitizeLabel(rawValue);

      const styleMatch = attrs.match(/\bstyle=["']([^"']*)["']/i);
      const style = styleMatch ? styleMatch[1] : '';

      if (isVertex) {
        const xMatch = (body + attrs).match(/\bx=["']([^"']+)["']/i);
        const yMatch = (body + attrs).match(/\by=["']([^"']+)["']/i);
        const wMatch = (body + attrs).match(/\bwidth=["']([^"']+)["']/i);
        const hMatch = (body + attrs).match(/\bheight=["']([^"']+)["']/i);

        const x = xMatch ? parseFloat(xMatch[1]) : 0;
        const y = yMatch ? parseFloat(yMatch[1]) : 0;
        const width = wMatch ? parseFloat(wMatch[1]) : 120;
        const height = hMatch ? parseFloat(hMatch[1]) : 60;

        if (style.includes('swimlane')) {
          containers.push({ id, label: cleanLabel || `Container ${id}`, x, y, width, height });
        } else {
          let shape: ExtractedTikzNode['shape'] = 'rectangle';
          if (style.includes('shape=cylinder')) shape = 'cylinder';
          else if (style.includes('rhombus')) shape = 'diamond';
          else if (style.includes('shape=cloud')) shape = 'cloud';
          else if (style.includes('shape=umlActor')) shape = 'actor';
          else if (style.includes('rounded=1')) shape = 'rounded rectangle';

          nodes.push({ id, label: cleanLabel || `Node ${id}`, x, y, width, height, shape });
        }
      } else if (isEdge) {
        const srcMatch = attrs.match(/\bsource=["']([^"']+)["']/i);
        const tgtMatch = attrs.match(/\btarget=["']([^"']+)["']/i);
        const source = srcMatch ? srcMatch[1] : '';
        const target = tgtMatch ? tgtMatch[1] : '';
        const isDashed = style.includes('dashed=1');
        const isBackEdge = style.includes('exitY=1') && style.includes('entryY=1');

        if (source && target) {
          edges.push({ source, target, label: cleanLabel, isDashed, isBackEdge });
        }
      }
    }
  }

  // If no nodes extracted, return minimal starter TikZ structure
  if (nodes.length === 0) {
    return `% LaTeX TikZ Export from Diagram AI
\\documentclass[tikz,border=10pt]{standalone}
\\usepackage{tikz}
\\begin{document}
\\begin{tikzpicture}
  % No nodes found in diagram
\\end{tikzpicture}
\\end{document}`;
  }

  // Normalize coordinates to cm scale
  const minX = Math.min(...nodes.map((n) => n.x));
  const minY = Math.min(...nodes.map((n) => n.y));

  // Generate Container Bounding Boxes
  const tikzContainers = containers.map((c) => {
    const tikzX = ((c.x - minX) / 100 * 2.5 * scale).toFixed(2);
    const tikzY = (-((c.y - minY) / 100 * 2.0 * scale)).toFixed(2);
    const tikzW = ((c.width / 100) * 2.5 * scale).toFixed(2);
    const tikzH = ((c.height / 100) * 2.0 * scale).toFixed(2);
    const safeLabel = formatLatexMath(c.label);

    return `  \\node[container_box, minimum width=${tikzW}cm, minimum height=${tikzH}cm] (${cleanId(c.id)}) at (${tikzX}, ${tikzY}) {};\n` +
           `  \\node[container_label] at (${cleanId(c.id)}.north west) [xshift=10pt, yshift=-8pt] {\\textbf{${safeLabel}}};`;
  });

  // Generate Node declarations
  const tikzNodes = nodes.map((n) => {
    const tikzX = ((n.x - minX) / 100 * 2.5 * scale).toFixed(2);
    const tikzY = (-((n.y - minY) / 100 * 2.0 * scale)).toFixed(2);
    const tikzW = ((n.width / 100) * 2.2 * scale).toFixed(2);
    const tikzH = ((n.height / 100) * 1.5 * scale).toFixed(2);
    const formattedLabel = formatLatexMath(n.label);

    let nodeStyle = 'box';
    if (n.shape === 'cylinder') nodeStyle = 'database';
    else if (n.shape === 'diamond') nodeStyle = 'decision';
    else if (n.shape === 'cloud') nodeStyle = 'cloud_box';

    return `  \\node[${nodeStyle}, minimum width=${tikzW}cm, minimum height=${tikzH}cm] (${cleanId(n.id)}) at (${tikzX}, ${tikzY}) {${formattedLabel}};`;
  });

  // Generate Directed Connectors
  const tikzEdges = edges.map((e) => {
    const dashOpt = e.isDashed ? ', dashed' : '';
    const labelCode = e.label ? ` node[midway, above, font=\\scriptsize, text=black!75] {${formatLatexMath(e.label)}}` : '';
    
    if (e.isBackEdge) {
      return `  \\draw[arrow, loop_arrow${dashOpt}] (${cleanId(e.source)}.south) -- ++(0, -0.6) -|${labelCode} (${cleanId(e.target)}.south);`;
    }

    return `  \\draw[arrow${dashOpt}] (${cleanId(e.source)}) --${labelCode} (${cleanId(e.target)});`;
  });

  const styleDefinitions = getThemeStyles(theme);

  const tikzBody = `\\begin{tikzpicture}[
${styleDefinitions}
]

  % ─── Subsystem Containers & Boundary Envelopes ───────────────────────
${tikzContainers.length > 0 ? tikzContainers.join('\n\n') : '  % No containers in this layout'}

  % ─── Components & Architectural Nodes ─────────────────────────────────
${tikzNodes.join('\n')}

  % ─── Directed Protocol Connectors & Feedback Loops ────────────────────
${tikzEdges.join('\n')}

\\end{tikzpicture}`;

  if (!includeWrapper) return tikzBody;

  return `% ====================================================================
% Generated by Diagram AI (Industrial Academic TikZ Exporter)
% Theme Preset: ${theme.toUpperCase()}
% Compatible with IEEE Transactions, ACM SIG, Springer LNCS & Nature Papers
% ====================================================================

\\documentclass[tikz,border=12pt]{standalone}
\\usepackage{tikz}
\\usepackage{amsmath, amssymb, amsfonts}
\\usetikzlibrary{shapes.geometric, shapes.symbols, arrows.meta, positioning, calc, backgrounds, fit}

\\begin{document}
${tikzBody}
\\end{document}`;
}

function getThemeStyles(theme: TikzExportOptions['theme']): string {
  switch (theme) {
    case 'ieee':
      return `    scale=1.0,
    every node/.style={transform shape},
    box/.style={
        rectangle, 
        draw=black, 
        thick, 
        fill=white, 
        rounded corners=1pt, 
        text centered, 
        font=\\small\\rmfamily,
        text width=2.4cm,
        inner sep=5pt
    },
    database/.style={
        cylinder, 
        draw=black, 
        thick, 
        fill=white, 
        shape border rotate=90, 
        aspect=0.25, 
        text centered, 
        font=\\small\\rmfamily,
        text width=2.2cm,
        inner sep=4pt
    },
    decision/.style={
        diamond, 
        draw=black, 
        thick, 
        fill=white, 
        aspect=1.4, 
        text centered, 
        font=\\small\\rmfamily,
        inner sep=2pt
    },
    cloud_box/.style={
        cloud, 
        draw=black, 
        thick, 
        fill=white, 
        aspect=1.8, 
        text centered, 
        font=\\small\\rmfamily
    },
    container_box/.style={
        rectangle, 
        draw=black!70, 
        dashed, 
        thick, 
        fill=black!2!white, 
        rounded corners=2pt
    },
    container_label/.style={
        font=\\footnotesize\\rmfamily\\scshape, 
        text=black!85
    },
    arrow/.style={
        -{Stealth[length=2.2mm, width=1.5mm]}, 
        draw=black, 
        thick
    },
    loop_arrow/.style={
        draw=black!80, 
        dashed
    }`;

    case 'nature':
      return `    scale=1.0,
    every node/.style={transform shape},
    box/.style={
        rectangle, 
        draw=teal!80!black, 
        line width=0.9pt, 
        fill=teal!8!white, 
        rounded corners=4pt, 
        text centered, 
        font=\\small\\sffamily,
        text width=2.5cm,
        inner sep=6pt
    },
    database/.style={
        cylinder, 
        draw=teal!90!black, 
        line width=0.9pt, 
        fill=emerald!10!white, 
        shape border rotate=90, 
        aspect=0.25, 
        text centered, 
        font=\\small\\sffamily,
        text width=2.3cm,
        inner sep=4pt
    },
    decision/.style={
        diamond, 
        draw=amber!80!black, 
        line width=0.9pt, 
        fill=amber!10!white, 
        aspect=1.4, 
        text centered, 
        font=\\small\\sffamily,
        inner sep=2pt
    },
    container_box/.style={
        rectangle, 
        draw=teal!60!black, 
        dashed, 
        line width=0.7pt, 
        fill=teal!3!white, 
        rounded corners=6pt
    },
    container_label/.style={
        font=\\footnotesize\\sffamily\\bfseries, 
        text=teal!90!black
    },
    arrow/.style={
        -{Stealth[length=2.5mm, width=1.8mm]}, 
        draw=teal!90!black, 
        line width=0.9pt
    },
    loop_arrow/.style={
        draw=amber!90!black, 
        dashed
    }`;

    case 'acm':
    case 'springer':
    case 'standard':
    default:
      return `    scale=1.0,
    every node/.style={transform shape},
    box/.style={
        rectangle, 
        draw=blue!80!black, 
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
    cloud_box/.style={
        cloud, 
        draw=gray!80!black, 
        thick, 
        fill=gray!5!white, 
        aspect=1.8, 
        text centered, 
        font=\\small\\sffamily
    },
    container_box/.style={
        rectangle, 
        draw=slate!60!black, 
        dashed, 
        thick, 
        fill=slate!3!white, 
        rounded corners=4pt
    },
    container_label/.style={
        font=\\footnotesize\\sffamily\\bfseries, 
        text=blue!90!black
    },
    arrow/.style={
        -{Stealth[length=2.5mm, width=1.8mm]}, 
        draw=black!85, 
        thick, 
        rounded corners=4pt
    },
    loop_arrow/.style={
        draw=orange!85!black, 
        dashed
    }`;
  }
}

function cleanId(id: string): string {
  return 'node_' + id.replace(/[^a-zA-Z0-9_]/g, '_');
}

function sanitizeLabel(text: string): string {
  if (!text) return '';
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Formats standard mathematical terms into LaTeX math-mode ($ ... $)
 */
export function formatLatexMath(text: string): string {
  if (!text) return '';

  let sanitized = text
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

  // Auto-convert common mathematical notations (matching both escaped and unescaped forms)
  sanitized = sanitized
    .replace(/O\(\s*N(?:\\_|[\s_])log(?:\\_|[\s_])N\s*\)/gi, '$O(N \\log N)$')
    .replace(/O\(\s*N\s*\)/gi, '$O(N)$')
    .replace(/O\(\s*1\s*\)/gi, '$O(1)$')
    .replace(/(?:^|\s)K\\_p(?:\b|\s)/g, (m) => m.replace('K\\_p', '$K_p$'))
    .replace(/(?:^|\s)K\\_i\/s(?:\b|\s)/g, (m) => m.replace('K\\_i/s', '$K_i/s$'))
    .replace(/(?:^|\s)K\\_d\*s(?:\b|\s)/g, (m) => m.replace('K\\_d*s', '$K_d \\cdot s$'))
    .replace(/(?:^|\s)e\(t\)(?:\b|\s)/g, (m) => m.replace('e(t)', '$e(t)$'))
    .replace(/(?:^|\s)r\(t\)(?:\b|\s)/g, (m) => m.replace('r(t)', '$r(t)$'))
    .replace(/(?:^|\s)u\(t\)(?:\b|\s)/g, (m) => m.replace('u(t)', '$u(t)$'))
    .replace(/(?:^|\s)y\(t\)(?:\b|\s)/g, (m) => m.replace('y(t)', '$y(t)$'))
    .replace(/(?:^|\s)W\\_q(?:\b|\s)/g, (m) => m.replace('W\\_q', '$W_q$'))
    .replace(/(?:^|\s)W\\_k(?:\b|\s)/g, (m) => m.replace('W\\_k', '$W_k$'))
    .replace(/(?:^|\s)W\\_v(?:\b|\s)/g, (m) => m.replace('W\\_v', '$W_v$'));

  return sanitized;
}

/**
 * Generates ready-to-paste LaTeX figure environment for LaTeX papers.
 */
export function generateFigureSnippet(title: string, filename = 'architecture.tex'): string {
  const cleanTitle = title || 'System Architecture';
  const cleanLabel = 'fig:' + cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

  return `% Paste into your LaTeX document (IEEE/ACM/Springer):
\\begin{figure}[t]
  \\centering
  \\input{${filename}}
  \\caption{System architecture and operational workflow for ${formatLatexMath(cleanTitle)}.}
  \\label{${cleanLabel}}
\\end{figure}`;
}

/**
 * Generates a BibTeX citation entry for students and researchers citing Diagram AI.
 */
export function generateBibtexCitation(title: string): string {
  const cleanKey = 'diagramai_' + (title || 'architecture').toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 20);
  const year = new Date().getFullYear();

  return `@misc{${cleanKey},
  title={{${title || 'System Architecture Diagram'}}},
  author={{Diagram AI System Architecture Engine}},
  year={${year}},
  howpublished={\\url{https://github.com/AbhaySingh97/Diagram-AI}},
  note={Generated with 2-Stage Deterministic Graph Drawing and Academic TikZ Compiler}
}`;
}
