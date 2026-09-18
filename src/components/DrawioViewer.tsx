import React, { useEffect, useRef, useCallback } from 'react';
import { repairAndValidateXml } from '../services/xmlParser';

interface DrawioViewerProps {
  xml: string;
  loadKey?: number;
  isDark?: boolean;
  onXmlUpdated?: (newXml: string) => void;
}

const BLANK_DIAGRAM_XML = `<mxfile host="app.diagrams.net">
  <diagram id="blank_canvas" name="Page-1">
    <mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1400" pageHeight="900" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`;

export const DrawioViewer: React.FC<DrawioViewerProps> = ({ xml, loadKey = 0, isDark = false, onXmlUpdated }) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Refs so the stable message listener always sees the latest values
  const xmlRef = useRef<string>(xml);
  const lastLoadedXmlRef = useRef<string>('');
  const loadingLockRef = useRef<boolean>(false);
  const isReadyRef = useRef<boolean>(false);
  const onXmlUpdatedRef = useRef(onXmlUpdated);
  const isDarkRef = useRef<boolean>(isDark);

  // Keep refs in sync with props on every render
  xmlRef.current = xml;
  onXmlUpdatedRef.current = onXmlUpdated;
  isDarkRef.current = isDark;

  const sendXmlToIframe = useCallback((rawXmlData: string) => {
    if (!iframeRef.current?.contentWindow) return;

    const dataToLoad = rawXmlData?.trim() ? rawXmlData : BLANK_DIAGRAM_XML;
    const xmlData = repairAndValidateXml(dataToLoad);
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
              config: {
                defaultEdgeStyle: { edgeStyle: 'orthogonalEdgeStyle', rounded: 1 },
                darkMode: isDarkRef.current,
                sidebar: false,
                format: false,
                libraries: false
              }
            }),
            '*'
          );
        }

        if (data.event === 'init') {
          isReadyRef.current = true;
          // Send either current diagram or the standard blank canvas
          sendXmlToIframe(xmlRef.current || BLANK_DIAGRAM_XML);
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
  }, [sendXmlToIframe]);

  // React to xml / loadKey changes after iframe init
  useEffect(() => {
    if (!isReadyRef.current) return;
    sendXmlToIframe(xml || BLANK_DIAGRAM_XML);
  }, [xml, loadKey, sendXmlToIframe]);

  // Draw.io embed URL: libraries=0 and format=0 keep Shapes & Format floating panels closed by default
  const embedUrl = `https://embed.diagrams.net/?embed=1&ui=min&spin=1&proto=json&configure=1&noSaveBtn=1&noExitBtn=1&libraries=0&format=0&sidebar=0&dark=${isDark ? '1' : '0'}`;

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-white dark:bg-black flex flex-col overflow-hidden transition-colors"
    >
      {/* Embedded diagrams.net iframe */}
      <iframe
        key={isDark ? 'drawio-dark' : 'drawio-light'}
        ref={iframeRef}
        src={embedUrl}
        className="w-full h-full border-0 bg-white dark:bg-black"
        title="Draw.io Diagram Editor"
        allow="clipboard-read; clipboard-write; fullscreen"
      />
    </div>
  );
};

