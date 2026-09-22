/**
 * Converts Draw.io XML into a standalone, high-fidelity Vector SVG string.
 */
export function exportDiagramToSvg(xml: string, title = 'Architecture Diagram'): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, 'text/xml');
  const cells = Array.from(doc.querySelectorAll('mxCell'));

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  interface SvgNode {
    id: string;
    label: string;
    x: number;
    y: number;
    width: number;
    height: number;
    isContainer: boolean;
    fillColor: string;
    strokeColor: string;
    textColor: string;
    shape: string;
  }

  interface SvgEdge {
    id: string;
    sourceId: string;
    targetId: string;
    label?: string;
    points: Array<{ x: number; y: number }>;
    style: string;
    color: string;
  }

  const nodes: SvgNode[] = [];
  const edges: SvgEdge[] = [];
  const nodePositionMap = new Map<string, { x: number; y: number; width: number; height: number }>();

  cells.forEach((cell) => {
    const id = cell.getAttribute('id');
    if (!id || id === '0' || id === '1') return;

    const isVertex = cell.getAttribute('vertex') === '1';
    const isEdge = cell.getAttribute('edge') === '1';
    const value = cell.getAttribute('value') || '';
    const style = cell.getAttribute('style') || '';
    const geometry = cell.querySelector('mxGeometry');

    const cleanLabel = value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || '';

    if (isVertex && geometry) {
      const x = parseFloat(geometry.getAttribute('x') || '0');
      const y = parseFloat(geometry.getAttribute('y') || '0');
      const width = parseFloat(geometry.getAttribute('width') || '180');
      const height = parseFloat(geometry.getAttribute('height') || '70');

      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + width);
      maxY = Math.max(maxY, y + height);

      nodePositionMap.set(id, { x, y, width, height });

      const isContainer = style.includes('swimlane') || style.includes('container=1');
      const fillColorMatch = style.match(/fillColor=([^;]+)/);
      const strokeColorMatch = style.match(/strokeColor=([^;]+)/);
      const fontColorMatch = style.match(/fontColor=([^;]+)/);

      nodes.push({
        id,
        label: cleanLabel,
        x,
        y,
        width,
        height,
        isContainer,
        fillColor: fillColorMatch ? fillColorMatch[1] : isContainer ? '#f8fafc' : '#ffffff',
        strokeColor: strokeColorMatch ? strokeColorMatch[1] : isContainer ? '#cbd5e1' : '#3b82f6',
        textColor: fontColorMatch ? fontColorMatch[1] : '#0f172a',
        shape: style.includes('cylinder') ? 'cylinder' : style.includes('rhombus') ? 'rhombus' : 'rounded'
      });
    } else if (isEdge) {
      const source = cell.getAttribute('source') || '';
      const target = cell.getAttribute('target') || '';
      const points: Array<{ x: number; y: number }> = [];

      const pointElements = cell.querySelectorAll('Array[as="points"] > mxPoint, mxGeometry > mxPoint');
      pointElements.forEach((p) => {
        const px = parseFloat(p.getAttribute('x') || '0');
        const py = parseFloat(p.getAttribute('y') || '0');
        if (px || py) {
          points.push({ x: px, y: py });
          minX = Math.min(minX, px);
          minY = Math.min(minY, py);
          maxX = Math.max(maxX, px);
          maxY = Math.max(maxY, py);
        }
      });

      const strokeColorMatch = style.match(/strokeColor=([^;]+)/);
      edges.push({
        id,
        sourceId: source,
        targetId: target,
        label: cleanLabel || undefined,
        points,
        style,
        color: strokeColorMatch ? strokeColorMatch[1] : '#64748b'
      });
    }
  });

  const padding = 50;
  if (!isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 800;
    maxY = 600;
  }

  const svgWidth = Math.max(maxX - minX + padding * 2, 400);
  const svgHeight = Math.max(maxY - minY + padding * 2, 300);
  const viewBox = `${minX - padding} ${minY - padding} ${svgWidth} ${svgHeight}`;

  const svgParts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${svgWidth}" height="${svgHeight}">`,
    `  <title>${escapeXml(title)}</title>`,
    `  <defs>`,
    `    <marker id="arrowhead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">`,
    `      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#64748b" />`,
    `    </marker>`,
    `    <style>`,
    `      .node-card { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }`,
    `      .node-title { font-weight: 600; font-size: 13px; }`,
    `      .edge-label { font-family: monospace; font-size: 11px; fill: #475569; }`,
    `    </style>`,
    `  </defs>`,
    `  <rect x="${minX - padding}" y="${minY - padding}" width="${svgWidth}" height="${svgHeight}" fill="#ffffff" />`
  ];

  // 1. Render Containers first (behind)
  nodes.filter((n) => n.isContainer).forEach((c) => {
    svgParts.push(
      `  <rect x="${c.x}" y="${c.y}" width="${c.width}" height="${c.height}" rx="8" fill="${c.fillColor}" stroke="${c.strokeColor}" stroke-width="1.5" stroke-dasharray="4 4" />`,
      `  <text x="${c.x + 12}" y="${c.y + 20}" font-family="sans-serif" font-size="12" font-weight="bold" fill="#334155">${escapeXml(c.label)}</text>`
    );
  });

  // 2. Render Edges
  edges.forEach((e) => {
    const src = nodePositionMap.get(e.sourceId);
    const tgt = nodePositionMap.get(e.targetId);
    if (!src || !tgt) return;

    const startX = src.x + src.width;
    const startY = src.y + src.height / 2;
    const endX = tgt.x;
    const endY = tgt.y + tgt.height / 2;

    let pathD = `M ${startX} ${startY}`;
    if (e.points.length > 0) {
      e.points.forEach((p) => {
        pathD += ` L ${p.x} ${p.y}`;
      });
      pathD += ` L ${endX} ${endY}`;
    } else {
      const midX = (startX + endX) / 2;
      pathD = `M ${startX} ${startY} L ${midX} ${startY} L ${midX} ${endY} L ${endX} ${endY}`;
    }

    const isDashed = e.style.includes('dashed=1');
    svgParts.push(
      `  <path d="${pathD}" fill="none" stroke="${e.color}" stroke-width="1.75" ${isDashed ? 'stroke-dasharray="4 4"' : ''} marker-end="url(#arrowhead)" />`
    );

    if (e.label) {
      const labelX = (startX + endX) / 2;
      const labelY = (startY + endY) / 2 - 6;
      svgParts.push(
        `  <text x="${labelX}" y="${labelY}" class="edge-label" text-anchor="middle">${escapeXml(e.label)}</text>`
      );
    }
  });

  // 3. Render Regular Vertices
  nodes.filter((n) => !n.isContainer).forEach((n) => {
    svgParts.push(
      `  <g class="node-card">`,
      `    <rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="6" fill="${n.fillColor}" stroke="${n.strokeColor}" stroke-width="1.5" />`,
      `    <text x="${n.x + n.width / 2}" y="${n.y + n.height / 2 + 4}" class="node-title" fill="${n.textColor}" text-anchor="middle">${escapeXml(n.label)}</text>`,
      `  </g>`
    );
  });

  svgParts.push(`</svg>`);
  return svgParts.join('\n');
}

/**
 * Downloads a standalone .svg file to user's disk.
 */
export function downloadSvgFile(svgContent: string, filename = 'architecture.svg'): void {
  const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Renders the diagram SVG onto an offscreen canvas at 300 DPI (3.125x scale) and triggers download.
 */
export async function exportDiagramTo300DpiPng(xml: string, title = 'Architecture Diagram'): Promise<void> {
  const svgString = exportDiagramToSvg(xml, title);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = 3.125; // 300 DPI vs 96 DPI screen resolution
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('Failed to create canvas 2D context'));
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);

        canvas.toBlob((pngBlob) => {
          URL.revokeObjectURL(url);
          if (!pngBlob) {
            reject(new Error('Failed to generate PNG blob'));
            return;
          }
          const pngUrl = URL.createObjectURL(pngBlob);
          const a = document.createElement('a');
          a.href = pngUrl;
          a.download = `${title.toLowerCase().replace(/\s+/g, '-') || 'diagram'}-300dpi.png`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(pngUrl);
          resolve();
        }, 'image/png');
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to rasterize SVG into 300 DPI image'));
    };
    img.src = url;
  });
}

function escapeXml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
