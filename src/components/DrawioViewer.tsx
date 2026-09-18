import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Maximize2, Minimize2, RefreshCw, Edit3 } from 'lucide-react';
import { repairAndValidateXml } from '../services/xmlParser';

interface DrawioViewerProps {
  xml: string;
  loadKey?: number;
  onXmlUpdated?: (newXml: string) => void;
}

export const DrawioViewer: React.FC<DrawioViewerProps> = ({ xml, loadKey = 0, onXmlUpdated }) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Refs so the stable message listener always sees the latest values
  const xmlRef = useRef<string>(xml);
  const lastLoadedXmlRef = useRef<string>('');
  const loadingLockRef = useRef<boolean>(false);
  const isReadyRef = useRef<boolean>(false);
  const onXmlUpdatedRef = useRef(onXmlUpdated);

  // Keep refs in sync with props on every render
  xmlRef.current = xml;
  onXmlUpdatedRef.current = onXmlUpdated;

  const sendXmlToIframe = useCallback((rawXmlData: string) => {
    if (!iframeRef.current?.contentWindow || !rawXmlData?.trim()) return;

    const xmlData = repairAndValidateXml(rawXmlData);
    if (!xmlData.includes('<mxfile') && !xmlData.includes('<mxGraphModel')) return;

    loadingLockRef.current = true;
    lastLoadedXmlRef.current = xmlData;

    const postLoad = () => {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ action: 'load', xml: xmlData, autosave: 1 }),
        '*'
      );
    };

    postLoad();
    setTimeout(postLoad, 80);
    setTimeout(postLoad, 250);
    setTimeout(postLoad, 600);
    setTimeout(() => { loadingLockRef.current = false; }, 2200);
  }, []);

  // Register the message listener ONCE — uses refs, no stale closures
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!event.data || typeof event.data !== 'string') return;
      try {
        const data = JSON.parse(event.data);

        if (data.event === 'configure') {
          iframeRef.current?.contentWindow?.postMessage(
            JSON.stringify({
              action: 'configure',
              config: { defaultEdgeStyle: { edgeStyle: 'orthogonalEdgeStyle', rounded: 1 } }
            }),
            '*'
          );
        }

        if (data.event === 'init') {
          isReadyRef.current = true;
          // Read xmlRef.current — always the latest xml prop value
          if (xmlRef.current) {
            sendXmlToIframe(xmlRef.current);
          }
        }

        if ((data.event === 'autosave' || data.event === 'save') && data.xml) {
          if (loadingLockRef.current) return;
          const vertexCount = (data.xml.match(/vertex="1"/g) || []).length;
          if (vertexCount === 0 && xmlRef.current) return;
          if (data.xml !== lastLoadedXmlRef.current) {
            lastLoadedXmlRef.current = data.xml;
            onXmlUpdatedRef.current?.(data.xml);
          }
        }
      } catch {
        // Non-JSON postMessage — ignore
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [sendXmlToIframe]); // sendXmlToIframe is stable (useCallback with empty deps)

  // React to xml / loadKey changes after iframe init
  useEffect(() => {
    if (!isReadyRef.current || !xml) return;
    // Send if XML changed or loadKey incremented (forced reload)
    sendXmlToIframe(xml);
  }, [xml, loadKey, sendXmlToIframe]);

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const reloadDiagram = () => sendXmlToIframe(xmlRef.current);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full bg-white flex flex-col overflow-hidden ${
        isFullscreen ? 'fixed inset-0 z-50' : ''
      }`}
    >
      {/* Floating Canvas Quick Bar */}
      <div className="absolute top-2.5 right-3 z-20 flex items-center space-x-1.5 bg-white px-2.5 py-1 rounded border border-slate-200 shadow-xs">
        <span className="text-[11px] text-slate-600 flex items-center gap-1.5 mr-0.5">
          <Edit3 className="w-3.5 h-3.5 text-slate-500" />
          <span>Canvas</span>
        </span>

        <div className="h-3 w-px bg-slate-200 mx-0.5" />

        <button
          onClick={reloadDiagram}
          className="p-1 rounded text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition"
          title="Reload diagram onto canvas"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={toggleFullscreen}
          className="p-1 rounded text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition"
          title={isFullscreen ? 'Exit fullscreen' : 'Full screen canvas'}
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Embedded diagrams.net iframe */}
      <iframe
        ref={iframeRef}
        src="https://embed.diagrams.net/?embed=1&ui=min&spin=1&proto=json&configure=1&noSaveBtn=1&libraries=1"
        className="w-full h-full border-0 bg-white"
        title="Draw.io Embedded Canvas"
        allow="clipboard-read; clipboard-write"
      />
    </div>
  );
};

