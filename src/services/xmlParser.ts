import { deflateRaw } from 'pako';

/**
 * Extracts and cleans Draw.io XML from LLM response
 */
export function extractXmlFromResponse(rawText: string): string | null {
  if (!rawText || typeof rawText !== 'string') return null;

  // 0. Clean thinking tags and decode HTML entities if model output was entity-encoded
  let text = rawText.replace(/<think>[\s\S]*?<\/think>/gi, '');
  if (text.includes('&lt;mxfile') || text.includes('&lt;mxGraphModel') || text.includes('&lt;mxCell')) {
    text = text
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'");
  }

  const candidates: string[] = [];

  // 1. Extract all fenced code blocks (```xml ... ```, ```drawio ... ```, ``` ... ```)
  const codeBlockRegex = /```(?:xml|drawio|html)?\s*([\s\S]*?)```/gi;
  let blockMatch: RegExpExecArray | null;
  while ((blockMatch = codeBlockRegex.exec(text)) !== null) {
    const rawContent = blockMatch[1].trim();
    if (
      rawContent.includes('<mxfile') ||
      rawContent.includes('<mxGraphModel') ||
      rawContent.includes('<root') ||
      rawContent.includes('<mxCell')
    ) {
      candidates.push(rawContent);
    }
  }

  // 2. Direct full tags matching (<mxfile ... </mxfile>)
  const mxfileRegex = /<mxfile[\s\S]*?<\/mxfile>/gi;
  let fileMatch: RegExpExecArray | null;
  while ((fileMatch = mxfileRegex.exec(text)) !== null) {
    candidates.push(fileMatch[0]);
  }

  // 3. Direct <mxGraphModel ... </mxGraphModel>
  const modelRegex = /<mxGraphModel[\s\S]*?<\/mxGraphModel>/gi;
  let modelMatch: RegExpExecArray | null;
  while ((modelMatch = modelRegex.exec(text)) !== null) {
    candidates.push(modelMatch[0]);
  }

  // 4. Direct <root ... </root>
  const rootRegex = /<root[\s\S]*?<\/root>/gi;
  let rootMatch: RegExpExecArray | null;
  while ((rootMatch = rootRegex.exec(text)) !== null) {
    candidates.push(rootMatch[0]);
  }

  // 5. Fallback: Search from first <mxfile or <mxGraphModel or <mxCell up to last closing tag
  const lastCloseIndex = Math.max(
    text.lastIndexOf('</mxfile>'),
    text.lastIndexOf('</mxGraphModel>'),
    text.lastIndexOf('</root>'),
    text.lastIndexOf('</mxCell>')
  );

  const firstOpenIndex = (() => {
    const iFile = text.indexOf('<mxfile');
    if (iFile !== -1) return iFile;
    const iModel = text.indexOf('<mxGraphModel');
    if (iModel !== -1) return iModel;
    const iRoot = text.indexOf('<root>');
    if (iRoot !== -1) return iRoot;
    const iCell = text.indexOf('<mxCell');
    if (iCell !== -1) return iCell;
    return -1;
  })();

  if (firstOpenIndex !== -1 && lastCloseIndex > firstOpenIndex) {
    const endTagEnd = text.indexOf('>', lastCloseIndex);
    if (endTagEnd !== -1) {
      candidates.push(text.slice(firstOpenIndex, endTagEnd + 1));
    }
  }

  // 6. Truncation Recovery: If model output was cut off mid-response, salvage all valid nodes & auto-close tags
  if (firstOpenIndex !== -1) {
    let rawTail = text.slice(firstOpenIndex).trim();
    // Strip trailing incomplete tag fragment (e.g. `<mxCell id="e2" style="...` that never closed with `>`)
    rawTail = rawTail.replace(/<[^>]*$/, '').trim();
    if (!rawTail.includes('</root>')) rawTail += '\n      </root>';
    if (!rawTail.includes('</mxGraphModel>')) rawTail += '\n    </mxGraphModel>';
    if (!rawTail.includes('</diagram>')) rawTail += '\n  </diagram>';
    if (!rawTail.includes('</mxfile>')) rawTail += '\n</mxfile>';
    candidates.push(rawTail);
  }

  // Evaluate candidates in reverse order (most complete / final code blocks come last)
  for (let i = candidates.length - 1; i >= 0; i--) {
    const candidate = candidates[i];
    const repaired = repairAndValidateXml(candidate);
    // Must be valid XML and contain at least 2 vertex nodes
    if (repaired && isValidXmlString(repaired) && (repaired.match(/vertex="1"/gi) || []).length >= 2) {
      return repaired;
    }
  }

  // If no candidate had >= 2 vertices, try best effort repair on candidates
  for (let i = candidates.length - 1; i >= 0; i--) {
    const bestEffort = repairAndValidateXml(candidates[i]);
    if (bestEffort && (bestEffort.match(/vertex="1"/gi) || []).length >= 2) {
      return bestEffort;
    }
  }

  return null;
}

/**
 * Validates whether an XML string can be parsed by the browser's DOMParser without error
 */
export function isValidXmlString(xml: string): boolean {
  if (typeof DOMParser === 'undefined') return true;
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xml, 'application/xml');
    const parserError = doc.querySelector('parsererror');
    return !parserError;
  } catch {
    return false;
  }
}

/**
 * Safely encodes HTML content for XML attributes (e.g. Draw.io mxCell value attribute).
 * Decodes existing entities first to avoid double-encoding (&amp;amp;), then converts <, >, ", and & to entities.
 */
export function escapeXmlAttribute(val: string): string {
  if (!val) return '';
  let s = val
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');

  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Ensures standard mxfile wrapper, cell 0 & 1 roots, parent attributes, directional arrows, collision-free layout, and valid XML structure
 */
export function repairAndValidateXml(xml: string): string {
  if (!xml) return '';
  let cleaned = xml.trim();

  // Strip leading/trailing markdown code fences if present
  cleaned = cleaned.replace(/^```(?:xml|drawio|html)?\s*/i, '');
  cleaned = cleaned.replace(/\s*```$/i, '');

  // Strip any trailing non-XML markdown text after the last valid XML tag
  const lastClosingTagPos = Math.max(
    cleaned.lastIndexOf('</mxfile>'),
    cleaned.lastIndexOf('</mxGraphModel>'),
    cleaned.lastIndexOf('</root>')
  );
  if (lastClosingTagPos !== -1) {
    const tagEnd = cleaned.indexOf('>', lastClosingTagPos);
    if (tagEnd !== -1 && tagEnd < cleaned.length - 1) {
      cleaned = cleaned.slice(0, tagEnd + 1);
    }
  }

  // Pre-sanitize all mxCell value attributes so raw HTML tags (e.g. <b>, <font>, <br>) are converted to XML entities
  cleaned = cleaned.replace(/<mxCell\s+([\s\S]*?)(\/?>)/gi, (fullMatch, body, closing) => {
    const valIndex = body.search(/\bvalue=(["'])/i);
    if (valIndex === -1) return fullMatch;

    const afterValStart = body.slice(valIndex + 7);
    const nextAttrMatch = afterValStart.search(/\s+(?:style|vertex|edge|parent|source|target|id|connectable|as)\s*=/i);

    let rawVal = '';
    let restOfBody = '';

    if (nextAttrMatch !== -1) {
      const chunkBeforeNextAttr = afterValStart.slice(0, nextAttrMatch);
      rawVal = chunkBeforeNextAttr.replace(/["']\s*$/, '');
      restOfBody = afterValStart.slice(nextAttrMatch);
    } else {
      rawVal = afterValStart.replace(/["']\s*$/, '');
      restOfBody = '';
    }

    const cleanVal = escapeXmlAttribute(rawVal);
    const prefix = body.slice(0, valIndex);
    return `<mxCell ${prefix}value="${cleanVal}"${restOfBody}${closing}`;
  });

  // Handle bare & inside attribute values and text
  cleaned = cleaned.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;');

  // Sanitize orphan/bare attributes (e.g., <mxCell value="..." We id="..."> -> strips orphan "We" to comply with XML specification)
  cleaned = cleaned.replace(/<(mxCell|mxGeometry|mxPoint|Array|mxGraphModel|root)\s+([^>]*?)(\/?>)/gi, (match, tag, attrString, closing) => {
    const validAttrRegex = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    const validAttrs: string[] = [];
    let m: RegExpExecArray | null;
    while ((m = validAttrRegex.exec(attrString)) !== null) {
      const name = m[1];
      const val = m[2] !== undefined ? m[2] : m[3];
      const escapedVal = name === 'value' ? escapeXmlAttribute(val) : val.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      validAttrs.push(`${name}="${escapedVal}"`);
    }
    if (validAttrs.length > 0) {
      return `<${tag} ${validAttrs.join(' ')}${closing}`;
    }
    return match;
  });

  // If attributes x,y,width,height are directly on mxCell without mxGeometry, convert them
  cleaned = cleaned.replace(
    /<mxCell([^>]*?)(?:\s*x="([^"]+)")(?:\s*y="([^"]+)")(?:\s*width="([^"]+)")(?:\s*height="([^"]+)")([^>]*?)(\/?>)/gi,
    (match, p1, x, y, w, h, p2) => {
      if (match.includes('<mxGeometry')) return match;
      const rest = `${p1} ${p2}`.replace(/\s+/g, ' ').trim();
      return `<mxCell ${rest}><mxGeometry x="${x}" y="${y}" width="${w}" height="${h}" as="geometry"/></mxCell>`;
    }
  );

  // Convert self-closing edge <mxCell ... edge="1" ... /> into <mxCell ...><mxGeometry relative="1" as="geometry"/></mxCell>
  cleaned = cleaned.replace(/<mxCell([^>]*?edge="1"[^>]*?)\/>/gi, (_match, attrs) => {
    return `<mxCell${attrs}><mxGeometry relative="1" as="geometry"/></mxCell>`;
  });

  // Ensure paired <mxCell ... edge="1" ...> has <mxGeometry relative="1" as="geometry"/>
  cleaned = cleaned.replace(/<mxCell([^>]*?edge="1"[^>]*?)>([\s\S]*?)<\/mxCell>/gi, (match, attrs, inner) => {
    if (!inner.includes('<mxGeometry')) {
      return `<mxCell${attrs}>${inner}\n  <mxGeometry relative="1" as="geometry"/>\n</mxCell>`;
    }
    return match;
  });

  // Ensure all vertices have <mxGeometry>
  cleaned = cleaned.replace(/<mxCell([^>]*?vertex="1"[^>]*?)\/>/gi, (_match, attrs) => {
    return `<mxCell${attrs}><mxGeometry x="100" y="100" width="160" height="65" as="geometry"/></mxCell>`;
  });

  // Ensure vertex <mxGeometry> has width and height attributes
  cleaned = cleaned.replace(/<mxGeometry([^>]*?as="geometry"[^>]*?)\/>/gi, (match, attrs) => {
    if (attrs.includes('relative="1"')) return match;
    let a = attrs;
    if (!a.includes('x=')) a += ' x="100"';
    if (!a.includes('y=')) a += ' y="100"';
    if (!a.includes('width=')) a += ' width="160"';
    if (!a.includes('height=')) a += ' height="65"';
    return `<mxGeometry${a}/>`;
  });

  // Ensure every mxCell vertex/edge has parent="1" if no parent attribute specified
  cleaned = cleaned.replace(/<mxCell\s+([^>]*?)(\/?>|>)/gi, (match, attrs, close) => {
    if (attrs.includes('id="0"') || attrs.includes('id="1"')) return match;
    if (!attrs.includes('parent=')) {
      return `<mxCell parent="1" ${attrs}${close}`;
    }
    return match;
  });

  // Single-pass edge style enhancement — handles ALL edges (with or without edgeStyle already)
  // Runs once per mxCell edge="1" element to prevent duplicate style attributes
  cleaned = cleaned.replace(/<mxCell([^>]*?edge="1"[^>]*?)>/gi, (_match, attrs) => {
    // Extract existing style value (if any)
    const styleMatch = attrs.match(/style="([^"]*)"/i);
    let s = styleMatch ? styleMatch[1] : '';

    if (!s.includes('edgeStyle='))         s += ';edgeStyle=orthogonalEdgeStyle;';
    if (!s.includes('rounded='))           s += ';rounded=1;';
    if (!s.includes('orthogonalLoop='))    s += ';orthogonalLoop=1;';
    if (!s.includes('jettySize='))         s += ';jettySize=auto;';
    if (!s.includes('html='))              s += ';html=1;';
    if (!s.includes('endArrow='))          s += ';endArrow=classic;endFill=1;';
    if (!s.includes('strokeWidth='))       s += ';strokeWidth=2;';
    if (!s.includes('labelBackgroundColor=')) s += ';labelBackgroundColor=#ffffff;labelBorderColor=none;';
    // Trim duplicate/leading semicolons
    s = s.replace(/;+/g, ';').replace(/^;+/, '').replace(/;+$/, '');

    if (styleMatch) {
      return `<mxCell${attrs.replace(/style="[^"]*"/i, `style="${s}"`)}>`;
    } else {
      return `<mxCell${attrs} style="${s}">`;
    }
  });

  // Single-pass vertex style enhancement — ensures html=1 and whiteSpace=wrap for proper text wrapping & HTML rendering
  cleaned = cleaned.replace(/<mxCell([^>]*?vertex="1"[^>]*?)>/gi, (_match, attrs) => {
    const styleMatch = attrs.match(/style="([^"]*)"/i);
    let s = styleMatch ? styleMatch[1] : '';

    if (!s.includes('html='))            s += ';html=1;';
    if (!s.includes('whiteSpace='))     s += ';whiteSpace=wrap;';
    if (!s.includes('overflow='))       s += ';overflow=hidden;';

    // Trim duplicate/leading semicolons
    s = s.replace(/;+/g, ';').replace(/^;+/, '').replace(/;+$/, '');

    if (styleMatch) {
      return `<mxCell${attrs.replace(/style="[^"]*"/i, `style="${s}"`)}>`;
    } else {
      return `<mxCell${attrs} style="${s}">`;
    }
  });

  // Auto-expand node geometry for rich multi-line content (UML classes, ERD tables, spec nodes)
  cleaned = cleaned.replace(
    /(<mxCell[^>]*?value="([^"]*)"[^>]*?vertex="1"[^>]*?>[\s\S]*?<mxGeometry[^>]*?width=")([\d.]+)"(\s+height=")([\d.]+)"/gi,
    (_match, p1, val, p3, p4, p5) => {
      let lineCount = (val.match(/<br\s*\/?>|\n|&lt;br\s*\/?&gt;/gi) || []).length + 1;
      let textLength = val.replace(/<[^>]*>|&[a-z]+;/gi, '').length;
      let w = parseFloat(p3);
      let h = parseFloat(p5);

      if (lineCount >= 4 || textLength > 90) {
        w = Math.max(w, 240);
        h = Math.max(h, Math.min(280, 50 + lineCount * 22));
      } else if (lineCount >= 2 || textLength > 35) {
        w = Math.max(w, 190);
        h = Math.max(h, 85);
      }

      return `${p1}${w}"${p4}${h}"`;
    }
  );

  // Parse existing vertices & edges
  const vertexRegex = /<mxCell([^>]*?id="([^"]+)"[^>]*?vertex="1"[^>]*?)>[\s\S]*?<mxGeometry([^>]*?x="([-\d.]+)"[^>]*?y="([-\d.]+)"[^>]*?width="([-\d.]+)"[^>]*?height="([-\d.]+)"[^>]*?)\/>/gi;
  const vertices: Array<{ fullMatch: string; id: string; x: number; y: number; w: number; h: number; newX?: number }> = [];
  let vm: RegExpExecArray | null;
  while ((vm = vertexRegex.exec(cleaned)) !== null) {
    vertices.push({
      fullMatch: vm[0],
      id: vm[2],
      x: parseFloat(vm[4]),
      y: parseFloat(vm[5]),
      w: parseFloat(vm[6]),
      h: parseFloat(vm[7])
    });
  }

  // Count edges (after enhancement above)
  const edgeCount = (cleaned.match(/<mxCell[^>]*?edge="1"/gi) || []).length;

  // AUTO-CONNECTOR: Only if LLM produced vertices with NO edges at all
  if (vertices.length >= 2 && edgeCount === 0) {
    // Sort vertices by visual flow: top-to-bottom rows, left-to-right within row
    const sortedVertices = [...vertices].sort((a, b) => {
      const yDiff = a.y - b.y;
      if (Math.abs(yDiff) > 80) return yDiff;
      return a.x - b.x;
    });

    // Determine primary direction: horizontal (same row) or vertical (stacked rows)
    const ySpread = sortedVertices[sortedVertices.length - 1].y - sortedVertices[0].y;
    const xSpread = sortedVertices.reduce((max, v) => Math.max(max, v.x), 0) - sortedVertices[0].x;
    const isHorizontal = xSpread > ySpread;

    const exitAttrs  = isHorizontal ? 'exitX=1;exitY=0.5;exitPerimeter=0;' : 'exitX=0.5;exitY=1;exitPerimeter=0;';
    const entryAttrs = isHorizontal ? 'entryX=0;entryY=0.5;entryPerimeter=0;' : 'entryX=0.5;entryY=0;entryPerimeter=0;';

    let autoEdgesXml = '';
    for (let i = 0; i < sortedVertices.length - 1; i++) {
      const src = sortedVertices[i].id;
      const tgt = sortedVertices[i + 1].id;
      const edgeId = `auto_edge_${i + 1}`;
      autoEdgesXml += `\n        <mxCell id="${edgeId}" edge="1" parent="1" source="${src}" target="${tgt}" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;endFill=1;strokeColor=#475569;strokeWidth=2;${exitAttrs}${entryAttrs}labelBackgroundColor=#ffffff;labelBorderColor=none;fontSize=11;">\n          <mxGeometry relative="1" as="geometry"/>\n        </mxCell>`;
    }

    if (cleaned.includes('</root>')) {
      cleaned = cleaned.replace('</root>', `${autoEdgesXml}\n      </root>`);
    }
  }

  // Automatic Horizontal Collision Resolver for Nodes in the Same Row
  try {
    const rows: Array<{ y: number; nodes: typeof vertices }> = [];
    vertices.forEach((node) => {
      let row = rows.find((r) => Math.abs(r.y - node.y) < 55);
      if (!row) {
        row = { y: node.y, nodes: [] };
        rows.push(row);
      }
      row.nodes.push(node);
    });

    const replacements = new Map<string, string>();
    rows.forEach((row) => {
      row.nodes.sort((a, b) => a.x - b.x);
      row.nodes.forEach((node, idx) => {
        if (idx > 0) {
          const prev = row.nodes[idx - 1];
          const minX = (prev.newX !== undefined ? prev.newX : prev.x) + prev.w + 60;
          if (node.x < minX) {
            node.newX = minX;
          } else {
            node.newX = node.x;
          }
        } else {
          node.newX = node.x;
        }

        if (node.newX !== undefined && node.newX !== node.x) {
          const oldGeo = `x="${node.x}"`;
          const newGeo = `x="${Math.round(node.newX)}"`;
          replacements.set(node.fullMatch, node.fullMatch.replace(oldGeo, newGeo));
        }
      });
    });

    replacements.forEach((newTag, oldTag) => {
      cleaned = cleaned.replace(oldTag, newTag);
    });
  } catch (err) {
    console.warn('Layout auto-spacing skipped:', err);
  }

  // Ensure <root> has <mxCell id="0" /> and <mxCell id="1" parent="0" />
  if (cleaned.includes('<root>')) {
    if (!/<mxCell\s+id="0"\s*\/?>/i.test(cleaned)) {
      cleaned = cleaned.replace('<root>', '<root>\n        <mxCell id="0" />\n        <mxCell id="1" parent="0" />');
    } else if (!/<mxCell\s+id="1"[^>]*\/?>/i.test(cleaned)) {
      cleaned = cleaned.replace(/<mxCell\s+id="0"\s*\/?>/i, '<mxCell id="0" />\n        <mxCell id="1" parent="0" />');
    }
  }

  // If XML was cut off mid-tag at the end, strip the broken trailing tag
  cleaned = cleaned.replace(/<[^>]*$/, '');

  // Auto-close missing tags in hierarchical order
  if (cleaned.includes('<root') && !cleaned.includes('</root>')) {
    cleaned += '\n</root>';
  }
  if (cleaned.includes('<mxGraphModel') && !cleaned.includes('</mxGraphModel>')) {
    cleaned += '\n</mxGraphModel>';
  }
  if (cleaned.includes('<diagram') && !cleaned.includes('</diagram>')) {
    cleaned += '\n</diagram>';
  }
  if (cleaned.includes('<mxfile') && !cleaned.includes('</mxfile>')) {
    cleaned += '\n</mxfile>';
  }

  // If starts with <mxGraphModel>, wrap it in <mxfile><diagram>
  if (cleaned.startsWith('<mxGraphModel') && !cleaned.includes('<mxfile')) {
    cleaned = `<mxfile host="app.diagrams.net">
  <diagram id="generated_diagram" name="Page-1">
    ${cleaned}
  </diagram>
</mxfile>`;
  }

  // If starts with <root>, wrap it in full model
  if (cleaned.startsWith('<root>') && !cleaned.includes('<mxGraphModel')) {
    cleaned = `<mxfile host="app.diagrams.net">
  <diagram id="generated_diagram" name="Page-1">
    <mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1400" pageHeight="900" math="0" shadow="0">
      ${cleaned}
    </mxGraphModel>
  </diagram>
</mxfile>`;
  }

  return cleaned;
}

/**
 * Generates an official diagrams.net URL with the XML embedded into the hash
 */
export function generateDrawioUrl(xml: string): string {
  try {
    const encoded = encodeURIComponent(xml);
    const deflated = deflateRaw(new TextEncoder().encode(encoded));
    
    let binary = '';
    const bytes = new Uint8Array(deflated);
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const b64 = btoa(binary);
    return `https://app.diagrams.net/#R${encodeURIComponent(b64)}`;
  } catch (err) {
    console.warn('Failed to compress XML for URL, fallback to raw', err);
    return `https://app.diagrams.net/`;
  }
}

/**
 * Download diagram as .drawio file
 */
export function downloadDrawioFile(xml: string, filename = 'diagram.drawio') {
  const blob = new Blob([xml], { type: 'application/vnd.jgraph.mxfile;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.drawio') ? filename : `${filename}.drawio`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Download diagram as .xml file
 */
export function downloadXmlFile(xml: string, filename = 'diagram.xml') {
  const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.xml') ? filename : `${filename}.xml`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export type ColorPalette = 'default' | 'ocean' | 'emerald' | 'amber' | 'purple' | 'cyberpunk' | 'monochrome';

export interface PaletteColors {
  name: string;
  fillColor: string;
  strokeColor: string;
  fontColor: string;
  edgeColor: string;
  bgHex: string;
}

export const COLOR_PALETTES: Record<ColorPalette, PaletteColors> = {
  default: {
    name: 'Sky Blue',
    fillColor: '#eff6ff',
    strokeColor: '#3b82f6',
    fontColor: '#1e3a8a',
    edgeColor: '#475569',
    bgHex: '#3b82f6'
  },
  ocean: {
    name: 'Ocean Deep',
    fillColor: '#e0f2fe',
    strokeColor: '#0284c7',
    fontColor: '#0369a1',
    edgeColor: '#0284c7',
    bgHex: '#0284c7'
  },
  emerald: {
    name: 'Emerald SaaS',
    fillColor: '#ecfdf5',
    strokeColor: '#10b981',
    fontColor: '#064e3b',
    edgeColor: '#059669',
    bgHex: '#10b981'
  },
  amber: {
    name: 'Sunset Amber',
    fillColor: '#fffbeb',
    strokeColor: '#f59e0b',
    fontColor: '#78350f',
    edgeColor: '#d97706',
    bgHex: '#f59e0b'
  },
  purple: {
    name: 'Royal Purple',
    fillColor: '#faf5ff',
    strokeColor: '#8b5cf6',
    fontColor: '#581c87',
    edgeColor: '#7c3aed',
    bgHex: '#8b5cf6'
  },
  cyberpunk: {
    name: 'Dark Cyberpunk',
    fillColor: '#181825',
    strokeColor: '#00f0ff',
    fontColor: '#f5f5f7',
    edgeColor: '#ff007f',
    bgHex: '#00f0ff'
  },
  monochrome: {
    name: 'Clean Blueprint',
    fillColor: '#ffffff',
    strokeColor: '#334155',
    fontColor: '#0f172a',
    edgeColor: '#64748b',
    bgHex: '#334155'
  }
};

/**
 * Transforms an existing Draw.io diagram's colors to a chosen color theme
 */
export function applyColorPalette(xml: string, paletteKey: ColorPalette): string {
  if (!xml || paletteKey === 'default') return xml;
  const palette = COLOR_PALETTES[paletteKey];
  if (!palette) return xml;

  let modified = xml;

  if (paletteKey === 'cyberpunk') {
    modified = modified.replace(/fillColor=#[0-9a-fA-F]{3,8}/gi, `fillColor=${palette.fillColor}`);
    modified = modified.replace(/fontColor=#[0-9a-fA-F]{3,8}/gi, `fontColor=${palette.fontColor}`);
    modified = modified.replace(/strokeColor=#[0-9a-fA-F]{3,8}/gi, `strokeColor=${palette.strokeColor}`);
  } else {
    // Normal recoloring
    modified = modified.replace(/fillColor=#[0-9a-fA-F]{3,8}/gi, `fillColor=${palette.fillColor}`);
    modified = modified.replace(/strokeColor=#[0-9a-fA-F]{3,8}/gi, `strokeColor=${palette.strokeColor}`);
  }

  // Update edges
  modified = modified.replace(/(edge="1"[^>]*?strokeColor=)#[0-9a-fA-F]{3,8}/gi, `$1${palette.edgeColor}`);

  return repairAndValidateXml(modified);
}

/**
 * Strips raw Draw.io XML blocks, XML headers, and code fences from the assistant message
 * so that the chat only displays the clean architectural breakdown and explanations.
 */
export function cleanAssistantChatResponse(rawText: string): string {
  if (!rawText || typeof rawText !== 'string') return '';

  let text = rawText;

  // 1. Remove thinking and thought tags
  text = text.replace(/<think>[\s\S]*?<\/think>/gi, '');
  text = text.replace(/<thought>[\s\S]*?<\/thought>/gi, '');

  // 2. Remove Draw.io XML headers and section labels
  text = text.replace(/#{1,4}\s*(?:Part\s*2\s*:\s*)?(?:📐\s*)?(?:Draw\.io\s*XML\s*Block|Draw\.io\s*XML\s*Code|Draw\.io\s*Diagram\s*XML|Draw\.io\s*XML|XML\s*Block|XML\s*Output|XML\s*Diagram|Diagram\s*XML)[\s\S]*?$/gi, '');

  // 3. Remove all code blocks with XML (closed or unclosed)
  text = text.replace(/```(?:xml|drawio|html)?[\s\S]*?(?:```|$)/gi, '');

  // 4. Remove raw mxfile / mxGraphModel / root / mxCell tags (closed or unclosed)
  text = text.replace(/<mxfile[\s\S]*?(?:<\/mxfile>|$)/gi, '');
  text = text.replace(/<mxGraphModel[\s\S]*?(?:<\/mxGraphModel>|$)/gi, '');
  text = text.replace(/<root[\s\S]*?(?:<\/root>|$)/gi, '');
  text = text.replace(/<mxCell[\s\S]*?(?:<\/mxCell>|\/>|$)/gi, '');
  text = text.replace(/<!--[\s\S]*?-->/gi, '');
  text = text.replace(/<\/?(?:mxfile|diagram|mxGraphModel|root|mxCell|mxGeometry)[^>]*>/gi, '');

  // 5. Clean up remaining headers or stray markers
  text = text.replace(/\*\*(?:Draw\.io\s*XML\s*Block|XML\s*Block):\*\*[\s\S]*$/gi, '');
  text = text.replace(/#{1,4}\s*(?:📐\s*)?(?:Draw\.io\s*XML\s*Block|XML\s*Block|XML\s*Code).*/gi, '');

  // 6. Filter out model scratchpad / self-reasoning lines (e.g. from DeepSeek/Qwen on OpenRouter)
  const lines = text.split('\n');
  const filteredLines = lines.filter((line) => {
    const trimmed = line.trim();
    if (!trimmed) return true;
    if (
      /^(?:yes\.?\s*)?(?:need\s+(?:create|decide|perhaps|ensure|make|include|understand)|we\s+(?:can\s+create|need\s+maybe|need\s+to)|let\s*(?:'s|me)\s+(?:create|design|build|construct)|okay,?\s+i\s+will|i\s+will\s+now|here\s+is\s+the\s+xml|need\s+understand\s+draw\.io)/i.test(
        trimmed
      )
    ) {
      return false;
    }
    return true;
  });
  text = filteredLines.join('\n');

  // 7. Clean up trailing markdown artifacts & whitespace
  text = text.replace(/```\s*$/g, '');
  text = text.replace(/\n{3,}/g, '\n\n').trim();

  return text || 'Diagram generated and updated on canvas.';
}

