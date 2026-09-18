import React, { useEffect, useRef, useCallback } from 'react';
import { LayoutGrid, FileText, Network, GitBranch } from 'lucide-react';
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

  const isEmpty = !xml || !xml.trim();

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-white dark:bg-[#121214] flex flex-col overflow-hidden transition-colors"
    >
      {/* Empty state overlay — shown when no diagram is loaded */}
      {isEmpty && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-50/95 dark:bg-[#121214]/95 pointer-events-none">
          <div className="flex flex-col items-center text-center max-w-sm px-6">
            {/* Clean IDE Architecture Icon */}
            <div className="w-14 h-14 rounded-2xl bg-white dark:bg-[#18181b] border border-slate-200 dark:border-zinc-800 flex items-center justify-center shadow-lg mb-5 text-indigo-500 dark:text-indigo-400">
              <LayoutGrid className="w-7 h-7" strokeWidth={1.75} />
            </div>
            <h3 className="text-sm font-semibold text-slate-800 dark:text-zinc-100 mb-1.5">
              Canvas Ready
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mb-5 leading-relaxed">
              Describe a system architecture, flowchart, or diagram in the assistant sidebar to generate.
            </p>
            {/* Example prompts */}
            <div className="flex flex-col gap-2 w-full">
              {[
                { icon: Network, text: 'Microservices architecture with API Gateway' },
                { icon: GitBranch, text: 'CI/CD pipeline with Docker and Kubernetes' },
                { icon: FileText, text: 'Convert system specification to architecture diagram' },
              ].map(({ icon: Icon, text }) => (
                <div
                  key={text}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white dark:bg-[#18181b] border border-slate-200 dark:border-zinc-800 text-left shadow-xs"
                >
                  <Icon className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
                  <span className="text-[11px] text-slate-600 dark:text-zinc-300">"{text}"</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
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

