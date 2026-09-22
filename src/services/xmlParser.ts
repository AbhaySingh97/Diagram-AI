import { deflateRaw } from 'pako';
import type { ColorPalette } from '../types';
import { extractSemanticGraphFromLlmResponse, compileSemanticGraphToXml } from './layoutEngine';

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

  // 7. Deterministic Semantic Graph Fallback: If model returned a structured JSON graph, compile it
  const semanticGraph = extractSemanticGraphFromLlmResponse(rawText);
  if (semanticGraph) {
    try {
      const generatedXml = compileSemanticGraphToXml(semanticGraph);
      if (generatedXml && (generatedXml.match(/vertex="1"/gi) || []).length >= 2) {
        return repairAndValidateXml(generatedXml);
      }
    } catch (e) {
      console.warn('Could not compile semantic graph to XML:', e);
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
 * Scans XML string character-by-character with full quote awareness.
 * 1. Safely escapes unescaped '<', '>', '&', and quotes inside XML attribute values (e.g. value="<b>text</b>").
 * 2. Removes invalid orphan/bare attribute tokens without '=' that would break XML parsers.
 * 3. Prevents any '>' inside attribute values from being misinterpreted as the end of the XML element tag.
 */
export function sanitizeXmlAttributes(xml: string): string {
  if (!xml) return '';
  let result = '';
  let i = 0;
  const len = xml.length;

  while (i < len) {
    if (xml[i] === '<') {
      // Check for comments <!-- ... -->
      if (xml.startsWith('<!--', i)) {
        const commentEnd = xml.indexOf('-->', i + 4);
        if (commentEnd === -1) {
          result += xml.slice(i);
          break;
        } else {
          result += xml.slice(i, commentEnd + 3);
          i = commentEnd + 3;
          continue;
        }
      }

      // Check for CDATA <![CDATA[ ... ]]>
      if (xml.startsWith('<![CDATA[', i)) {
        const cdataEnd = xml.indexOf(']]>', i + 9);
        if (cdataEnd === -1) {
          result += xml.slice(i);
          break;
        } else {
          result += xml.slice(i, cdataEnd + 3);
          i = cdataEnd + 3;
          continue;
        }
      }

      // Check for closing tags </tagName>
      if (xml[i + 1] === '/') {
        const closeEnd = xml.indexOf('>', i + 2);
        if (closeEnd === -1) {
          result += xml.slice(i);
          break;
        } else {
          result += xml.slice(i, closeEnd + 1);
          i = closeEnd + 1;
          continue;
        }
      }

      // Check for XML declarations <?xml ... ?>
      if (xml[i + 1] === '?') {
        const declEnd = xml.indexOf('?>', i + 2);
        if (declEnd === -1) {
          result += xml.slice(i);
          break;
        } else {
          result += xml.slice(i, declEnd + 2);
          i = declEnd + 2;
          continue;
        }
      }

      // Opening or self-closing tag: <tag ... > or <tag ... />
      let tagStart = i + 1;
      while (tagStart < len && /\s/.test(xml[tagStart])) tagStart++;
      let tagEnd = tagStart;
      while (tagEnd < len && /[a-zA-Z0-9_:-]/.test(xml[tagEnd])) tagEnd++;
      const tagName = xml.slice(tagStart, tagEnd);

      if (!tagName) {
        result += '&lt;';
        i++;
        continue;
      }

      let attrPos = tagEnd;
      let isSelfClosing = false;
      const attributes: { name: string; value: string }[] = [];

      while (attrPos < len) {
        while (attrPos < len && /\s/.test(xml[attrPos])) attrPos++;

        if (attrPos >= len) break;

        if (xml[attrPos] === '/') {
          if (attrPos + 1 < len && xml[attrPos + 1] === '>') {
            isSelfClosing = true;
            attrPos += 2;
            break;
          }
        }
        if (xml[attrPos] === '>') {
          attrPos++;
          break;
        }

        let attrNameStart = attrPos;
        while (attrPos < len && /[a-zA-Z0-9_:-]/.test(xml[attrPos])) attrPos++;
        const attrName = xml.slice(attrNameStart, attrPos);

        if (!attrName) {
          attrPos++;
          continue;
        }

        while (attrPos < len && /\s/.test(xml[attrPos])) attrPos++;

        if (attrPos < len && xml[attrPos] === '=') {
          attrPos++;
          while (attrPos < len && /\s/.test(xml[attrPos])) attrPos++;

          let attrVal = '';
          if (attrPos < len && (xml[attrPos] === '"' || xml[attrPos] === "'")) {
            const quoteChar = xml[attrPos];
            attrPos++;
            const valStart = attrPos;
            while (attrPos < len && xml[attrPos] !== quoteChar) {
              attrPos++;
            }
            attrVal = xml.slice(valStart, attrPos);
            if (attrPos < len && xml[attrPos] === quoteChar) {
              attrPos++;
            }
          } else {
            const valStart = attrPos;
            while (attrPos < len && !/[\s>\/]/.test(xml[attrPos])) {
              attrPos++;
            }
            attrVal = xml.slice(valStart, attrPos);
          }

          attributes.push({ name: attrName, value: attrVal });
        }
      }

      const formattedAttrs = attributes.map((a) => {
        const escaped = a.name === 'value'
          ? escapeXmlAttribute(a.value)
          : a.value
              .replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;')
              .replace(/"/g, '&quot;');
        return `${a.name}="${escaped}"`;
      }).join(' ');

      result += `<${tagName}${formattedAttrs ? ' ' + formattedAttrs : ''}${isSelfClosing ? '/>' : '>'}`;
      i = attrPos;
    } else {
      result += xml[i];
      i++;
    }
  }

  return result;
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

  // Quote-aware XML attribute sanitization
  cleaned = sanitizeXmlAttributes(cleaned);

  // Handle bare & inside attribute values and text
  cleaned = cleaned.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;');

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
  interface ParsedVertex {
    id: string;
    parent: string;
    x: number;
    y: number;
    w: number;
    h: number;
    isContainer: boolean;
  }

  const vertices: ParsedVertex[] = [];
  const vertexCellRegex = /<mxCell\b([^>]*?vertex="1"[^>]*?)>(?:([\s\S]*?)<\/mxCell>)?/gi;
  let vm: RegExpExecArray | null;
  while ((vm = vertexCellRegex.exec(cleaned)) !== null) {
    const attrs = vm[1];
    const inner = vm[2] || '';
    const idMatch = attrs.match(/\bid="([^"]+)"/i);
    if (!idMatch) continue;
    const id = idMatch[1];
    const parentMatch = attrs.match(/\bparent="([^"]+)"/i);
    const parent = parentMatch ? parentMatch[1] : '1';
    const isContainer = /swimlane|shape=swimlane/i.test(attrs);

    const geoMatch = inner.match(/<mxGeometry\b([^>]*?)\/?>/i);
    const geoAttrs = geoMatch ? geoMatch[1] : '';
    const xm = geoAttrs.match(/\bx="([-\d.]+)"/i);
    const ym = geoAttrs.match(/\by="([-\d.]+)"/i);
    const wm = geoAttrs.match(/\bwidth="([-\d.]+)"/i);
    const hm = geoAttrs.match(/\bheight="([-\d.]+)"/i);

    vertices.push({
      id,
      parent,
      x: xm ? parseFloat(xm[1]) : 100,
      y: ym ? parseFloat(ym[1]) : 100,
      w: wm ? parseFloat(wm[1]) : 160,
      h: hm ? parseFloat(hm[1]) : 60,
      isContainer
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

  // Coordinate Normalization & De-Collision (prevents runaway coordinate offsets and huge blank canvas tiling)
  try {
    const topLevelNodes = vertices.filter((v) => v.parent === '1' || v.parent === '0' || v.parent === '');
    if (topLevelNodes.length > 0) {
      const minX = Math.min(...topLevelNodes.map((n) => n.x));
      const minY = Math.min(...topLevelNodes.map((n) => n.y));

      // If diagram is pushed way out or has negative coordinates, normalize to standard canvas origin (60, 60)
      const needShiftX = isFinite(minX) && (minX < 20 || minX > 160);
      const needShiftY = isFinite(minY) && (minY < 20 || minY > 160);
      const shiftX = needShiftX ? 60 - minX : 0;
      const shiftY = needShiftY ? 60 - minY : 0;

      // Check for exact duplicate positions (direct overlaps)
      const updates = new Map<string, { newX?: number; newY?: number }>();
      const occupiedCoords = new Set<string>();

      topLevelNodes.forEach((node) => {
        let curX = Math.round(node.x + shiftX);
        let curY = Math.round(node.y + shiftY);

        // De-collision for exact overlaps only (ignore containers/swimlanes which naturally share top-left)
        if (!node.isContainer) {
          let coordKey = `${curX},${curY}`;
          while (occupiedCoords.has(coordKey)) {
            curX += node.w + 40;
            coordKey = `${curX},${curY}`;
          }
          occupiedCoords.add(coordKey);
        }

        if (curX !== node.x || curY !== node.y) {
          updates.set(node.id, { newX: curX, newY: curY });
        }
      });

      // Apply updates cleanly to each specific mxCell vertex
      if (updates.size > 0) {
        cleaned = cleaned.replace(/<mxCell\b([^>]*?vertex="1"[^>]*?)>([\s\S]*?)<\/mxCell>/gi, (fullMatch, cellAttrs, inner) => {
          const idMatch = cellAttrs.match(/\bid="([^"]+)"/i);
          if (!idMatch) return fullMatch;
          const update = updates.get(idMatch[1]);
          if (!update) return fullMatch;

          const newInner = inner.replace(/<mxGeometry\b([^>]*?)\/?>/i, (_geoMatch: string, geoAttrs: string) => {
            let updatedGeo = geoAttrs;
            if (update.newX !== undefined) {
              if (/\bx="[-\d.]+"/i.test(updatedGeo)) {
                updatedGeo = updatedGeo.replace(/\bx="[-\d.]+"/i, `x="${update.newX}"`);
              } else {
                updatedGeo += ` x="${update.newX}"`;
              }
            }
            if (update.newY !== undefined) {
              if (/\by="[-\d.]+"/i.test(updatedGeo)) {
                updatedGeo = updatedGeo.replace(/\by="[-\d.]+"/i, `y="${update.newY}"`);
              } else {
                updatedGeo += ` y="${update.newY}"`;
              }
            }
            return `<mxGeometry${updatedGeo}/>`;
          });
          return `<mxCell${cellAttrs}>${newInner}</mxCell>`;
        });

        // Also shift explicit waypoints on top-level edges if canvas was shifted
        if (Math.abs(shiftX) > 0 || Math.abs(shiftY) > 0) {
          cleaned = cleaned.replace(/<mxCell\b([^>]*?edge="1"[^>]*?)>([\s\S]*?)<\/mxCell>/gi, (edgeMatch, edgeAttrs, inner) => {
            const parentMatch = edgeAttrs.match(/\bparent="([^"]+)"/i);
            const parentId = parentMatch ? parentMatch[1] : '1';
            if (parentId !== '1' && parentId !== '0') return edgeMatch;

            const newInner = inner.replace(/<mxPoint\b([^>]*?)\/?>/gi, (_ptMatch: string, ptAttrs: string) => {
              const xm = ptAttrs.match(/\bx="([-\d.]+)"/i);
              const ym = ptAttrs.match(/\by="([-\d.]+)"/i);
              let res = ptAttrs;
              if (xm) {
                const nx = Math.round(parseFloat(xm[1]) + shiftX);
                res = res.replace(/\bx="[-\d.]+"/i, `x="${nx}"`);
              }
              if (ym) {
                const ny = Math.round(parseFloat(ym[1]) + shiftY);
                res = res.replace(/\by="[-\d.]+"/i, `y="${ny}"`);
              }
              return `<mxPoint${res}/>`;
            });
            return `<mxCell${edgeAttrs}>${newInner}</mxCell>`;
          });
        }
      }
    }
  } catch (err) {
    console.warn('Coordinate normalization skipped:', err);
  }

  // Prune Empty / Ghost Containers (e.g. leftover swimlanes from previous diagrams with no children or edges)
  try {
    const containerNodes = vertices.filter((v) => v.isContainer);
    if (containerNodes.length > 0) {
      const nonContainerNodes = vertices.filter((v) => !v.isContainer && v.id !== '0' && v.id !== '1');
      const edgeMatches = [...cleaned.matchAll(/<mxCell\b[^>]*?edge="1"[^>]*?(?:source="([^"]+)"|target="([^"]+)")/gi)];
      const connectedNodeIds = new Set<string>();
      edgeMatches.forEach((m) => {
        if (m[1]) connectedNodeIds.add(m[1]);
        if (m[2]) connectedNodeIds.add(m[2]);
      });

      const emptyContainerIds = new Set<string>();

      containerNodes.forEach((c) => {
        // Check if any node is a child of this container by parent ID
        const hasParentChild = nonContainerNodes.some((n) => n.parent === c.id);
        
        // Check if any node is visually contained inside this container's bounds
        const hasContainedChild = nonContainerNodes.some((n) => {
          return (
            n.x >= c.x - 30 &&
            n.x + n.w <= c.x + c.w + 30 &&
            n.y >= c.y - 10 &&
            n.y + n.h <= c.y + c.h + 30
          );
        });

        // Check if any edge connects to the container itself
        const hasEdge = connectedNodeIds.has(c.id);

        if (!hasParentChild && !hasContainedChild && !hasEdge) {
          emptyContainerIds.add(c.id);
        }
      });

      if (emptyContainerIds.size > 0) {
        cleaned = cleaned.replace(/<mxCell\b([^>]*?vertex="1"[^>]*?)>(?:[\s\S]*?<\/mxCell>)?/gi, (fullMatch, attrs) => {
          const idMatch = attrs.match(/\bid="([^"]+)"/i);
          if (idMatch && emptyContainerIds.has(idMatch[1])) {
            return '';
          }
          return fullMatch;
        });
      }
    }
  } catch (err) {
    console.warn('Ghost container pruning skipped:', err);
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
    <mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="1400" pageHeight="900" math="0" shadow="0">
      ${cleaned}
    </mxGraphModel>
  </diagram>
</mxfile>`;
  }

  // Strict enforcement: page="0" for infinite continuous canvas without 100 blank page tiling
  cleaned = cleaned.replace(/<mxGraphModel([^>]*?)\bpage="1"/gi, '<mxGraphModel$1page="0"');
  cleaned = cleaned.replace(/<mxGraphModel\b(?![^>]*\bpage=)/gi, '<mxGraphModel page="0"');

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

export type { ColorPalette } from '../types';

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
  },
  ieee_paper: {
    name: '🎓 IEEE Monochrome Paper',
    fillColor: '#ffffff',
    strokeColor: '#000000',
    fontColor: '#000000',
    edgeColor: '#1a1a1a',
    bgHex: '#000000'
  },
  acm_paper: {
    name: '📄 ACM Cool Slate',
    fillColor: '#f1f5f9',
    strokeColor: '#334155',
    fontColor: '#0f172a',
    edgeColor: '#475569',
    bgHex: '#475569'
  },
  nature_viridis: {
    name: '🔬 Nature Viridis',
    fillColor: '#f0fdfa',
    strokeColor: '#0d9488',
    fontColor: '#134e4a',
    edgeColor: '#0f766e',
    bgHex: '#0d9488'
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

  // 2. Remove Draw.io XML headers and section labels (e.g. Phase 4 / Part 2)
  text = text.replace(/#{1,4}\s*(?:[📐\s]*)?(?:Part\s*\d+\s*:\s*|Phase\s*\d+\s*:\s*)?(?:[📐\s]*)?(?:Production\s*)?(?:Draw\.io\s*XML\s*Canvas|Draw\.io\s*XML\s*Block|Draw\.io\s*XML\s*Code|Draw\.io\s*Diagram\s*XML|Draw\.io\s*XML|XML\s*Canvas|XML\s*Block|XML\s*Code|XML\s*Output|XML\s*Diagram|Diagram\s*XML)[\s\S]*?$/gi, '');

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
  text = text.replace(/\*\*(?:Draw\.io\s*XML\s*Block|XML\s*Block|Draw\.io\s*Canvas):\*\*[\s\S]*$/gi, '');
  text = text.replace(/#{1,4}\s*(?:[📐\s]*)?(?:Part\s*\d+\s*:\s*|Phase\s*\d+\s*:\s*)?(?:[📐\s]*)?(?:Production\s*)?(?:Draw\.io\s*XML\s*Canvas|Draw\.io\s*XML\s*Block|XML\s*Block|XML\s*Code|XML\s*Canvas|XML).*/gi, '');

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

