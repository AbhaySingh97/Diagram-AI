import React, { useEffect, useRef, useCallback } from 'react';
import { repairAndValidateXml } from '../services/xmlParser';
import { computeDiagramDiff } from '../services/diagramDiffService';

interface DrawioViewerProps {
  xml: string;
  loadKey?: number;
  isDark?: boolean;
  onXmlUpdated?: (newXml: string) => void;
  onCanvasEdited?: (newXml: string, diffSummary: string) => void;
}

const BLANK_DIAGRAM_XML = `<mxfile host="app.diagrams.net">
  <diagram id="blank_canvas" name="Page-1">
    <mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="1400" pageHeight="900" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`;

export const DrawioViewer: React.FC<DrawioViewerProps> = ({
  xml,
  loadKey = 0,
  isDark = false,
  onXmlUpdated,
  onCanvasEdited
}) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Refs so the stable message listener always sees the latest values
  const xmlRef = useRef<string>(xml);
  const lastLoadedXmlRef = useRef<string>('');
  const loadingLockRef = useRef<boolean>(false);
  const isReadyRef = useRef<boolean>(false);
  const onXmlUpdatedRef = useRef(onXmlUpdated);
  const onCanvasEditedRef = useRef(onCanvasEdited);
  const isDarkRef = useRef<boolean>(isDark);

  // Keep refs in sync with props on every render
  useEffect(() => {
    xmlRef.current = xml;
    onXmlUpdatedRef.current = onXmlUpdated;
    onCanvasEditedRef.current = onCanvasEdited;
    isDarkRef.current = isDark;
  });

  // Helper to post message to the diagrams.net iframe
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

    const triggerFit = () => {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ action: 'fit' }),
        '*'
      );
    };

    postLoad();
    setTimeout(postLoad, 80);
    setTimeout(postLoad, 250);
    setTimeout(() => {
      postLoad();
      triggerFit();
    }, 600);
    setTimeout(triggerFit, 1100);
    setTimeout(() => {
      loadingLockRef.current = false;
    }, 2200);
  }, []);

  // Set up message listener for Draw.io iframe communication
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!event.data || typeof event.data !== 'string') return;

      let msg: any;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }

      if (msg.event === 'configure') {
        iframeRef.current?.contentWindow?.postMessage(
          JSON.stringify({
            action: 'configure',
            config: {
              defaultEdgeStyle: { edgeStyle: 'orthogonalEdgeStyle', rounded: 1 },
              darkMode: isDarkRef.current,
              sidebar: true,
              format: true,
              libraries: true,
              pageVisible: false,
              grid: true
            }
          }),
          '*'
        );
      }

      if (msg.event === 'init') {
        isReadyRef.current = true;
        sendXmlToIframe(xmlRef.current || BLANK_DIAGRAM_XML);
      }

      if ((msg.event === 'autosave' || msg.event === 'save') && msg.xml) {
        if (loadingLockRef.current) return;

        const vertexCount = (msg.xml.match(/vertex="1"/g) || []).length;
        if (vertexCount === 0 && xmlRef.current) return;

        if (msg.xml !== lastLoadedXmlRef.current) {
          const oldXml = lastLoadedXmlRef.current;
          lastLoadedXmlRef.current = msg.xml;
          onXmlUpdatedRef.current?.(msg.xml);

          if (oldXml && onCanvasEditedRef.current) {
            try {
              const diff = computeDiagramDiff(oldXml, msg.xml);
              if (diff.hasChanges) {
                onCanvasEditedRef.current(msg.xml, diff.summaryText);
              }
            } catch (err) {
              console.warn('[DrawioViewer] Failed to compute canvas diff:', err);
            }
          }
        }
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

  // Draw.io embed URL: ui=atlas enables full editing tools, pv=0 disables page tiling/blank pages, fit=1 centers diagram
  const embedUrl = `https://embed.diagrams.net/?embed=1&ui=atlas&spin=1&proto=json&configure=1&noSaveBtn=1&noExitBtn=1&libraries=1&format=1&sidebar=1&pv=0&fit=1&dark=${isDark ? '1' : '0'}`;

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-white dark:bg-[#121214] flex flex-col overflow-hidden transition-colors"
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

