/**
 * shareService.ts
 * Encode/decode diagram XML into a shareable URL hash.
 * Uses base64 encoding (no server required).
 */

const HASH_PREFIX = '#diagram=';

export function encodeDiagramToUrl(xml: string): string {
  try {
    const encoded = btoa(unescape(encodeURIComponent(xml)));
    const url = `${window.location.origin}${window.location.pathname}${HASH_PREFIX}${encoded}`;
    return url;
  } catch (err) {
    console.error('Failed to encode diagram URL:', err);
    return window.location.href;
  }
}

export function decodeDiagramFromUrl(): string | null {
  try {
    const hash = window.location.hash;
    if (!hash.startsWith(HASH_PREFIX)) return null;
    const encoded = hash.slice(HASH_PREFIX.length);
    if (!encoded) return null;
    const xml = decodeURIComponent(escape(atob(encoded)));
    // Validate it looks like drawio XML
    if (!xml.includes('<mxGraphModel') && !xml.includes('<mxfile')) return null;
    return xml;
  } catch {
    return null;
  }
}

export function clearDiagramFromUrl(): void {
  // Remove the hash without triggering a page reload
  history.replaceState(null, '', window.location.pathname + window.location.search);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    // Fallback for non-secure contexts
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    const success = document.execCommand('copy');
    document.body.removeChild(textArea);
    return success;
  } catch {
    return false;
  }
}
