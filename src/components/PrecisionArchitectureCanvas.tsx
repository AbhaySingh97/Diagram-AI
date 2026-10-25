import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize,
  Activity,
  Layers,
  Search,
  Download,
  Check,
  ShieldCheck,
  Cpu,
  Database,
  Cloud,
  Globe,
  Radio,
  FileCode,
  Sparkles,
  Loader2
} from 'lucide-react';
import {
  recompileXmlWithMultiRoutePrecision,
  getCategoryStyles,
  type CompiledArchitecture,
  type CompiledNode
} from '../services/architectureGraphEngine';
import { exportDiagramToSvg, downloadSvgFile } from '../services/vectorExporter';
import { ArchitectureStencilPalette, type ArchitectureStencil } from './ArchitectureStencilPalette';
import { applyElkLayoutToXml } from '../services/elkLayoutEngine';

export interface CollaboratorCursor {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
}

interface PrecisionArchitectureCanvasProps {
  xml: string;
  diagramTitle?: string;
  isDark?: boolean;
  onXmlUpdated?: (newXml: string) => void;
  onSwitchToDrawio?: () => void;
  onDeepenArchitecture?: () => void;
  collaboratorCursors?: CollaboratorCursor[];
  onCursorMove?: (x: number, y: number) => void;
}

// Built-in starter templates for immediate exploration
const STARTER_TEMPLATES = [
  {
    title: 'Cloud Microservices',
    xml: `<mxfile host="app.diagrams.net"><diagram id="demo" name="Cloud"><mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="vpc" value="AWS Cloud VPC" style="swimlane;whiteSpace=wrap;html=1;fillColor=#f8fafc;strokeColor=#0284c7;strokeWidth=1.5;dashed=1;" vertex="1" parent="1"><mxGeometry x="180" y="40" width="700" height="340" as="geometry"/></mxCell><mxCell id="c1" value="Web &amp; Mobile Client" style="rounded=1;fillColor=#e0f2fe;strokeColor=#0284c7;strokeWidth=2;" vertex="1" parent="1"><mxGeometry x="20" y="160" width="130" height="60" as="geometry"/></mxCell><mxCell id="gw" value="API Gateway" style="rounded=1;fillColor=#fef3c7;strokeColor=#f59e0b;strokeWidth=2;" vertex="1" parent="vpc"><mxGeometry x="40" y="120" width="130" height="60" as="geometry"/></mxCell><mxCell id="auth" value="Auth Service" style="rounded=1;fillColor=#f3e8ff;strokeColor=#9333ea;strokeWidth=2;" vertex="1" parent="vpc"><mxGeometry x="220" y="60" width="130" height="60" as="geometry"/></mxCell><mxCell id="order" value="Order Service" style="rounded=1;fillColor=#f3e8ff;strokeColor=#9333ea;strokeWidth=2;" vertex="1" parent="vpc"><mxGeometry x="220" y="180" width="130" height="60" as="geometry"/></mxCell><mxCell id="redis" value="Redis Cache" style="shape=cylinder3;fillColor=#fee2e2;strokeColor=#ef4444;strokeWidth=2;" vertex="1" parent="vpc"><mxGeometry x="400" y="60" width="120" height="60" as="geometry"/></mxCell><mxCell id="db" value="Postgres DB" style="shape=cylinder3;fillColor=#d1fae5;strokeColor=#10b981;strokeWidth=2;" vertex="1" parent="vpc"><mxGeometry x="400" y="180" width="120" height="60" as="geometry"/></mxCell><mxCell id="e1" style="edgeStyle=orthogonalEdgeStyle;rounded=1;strokeColor=#0284c7;strokeWidth=2;" edge="1" parent="1" source="c1" target="gw"><mxGeometry relative="1" as="geometry"/></mxCell><mxCell id="e2" style="edgeStyle=orthogonalEdgeStyle;rounded=1;strokeColor=#9333ea;strokeWidth=2;" edge="1" parent="1" source="gw" target="auth"><mxGeometry relative="1" as="geometry"/></mxCell><mxCell id="e3" style="edgeStyle=orthogonalEdgeStyle;rounded=1;strokeColor=#9333ea;strokeWidth=2;" edge="1" parent="1" source="gw" target="order"><mxGeometry relative="1" as="geometry"/></mxCell><mxCell id="e4" style="edgeStyle=orthogonalEdgeStyle;rounded=1;strokeColor=#ef4444;strokeWidth=2;" edge="1" parent="1" source="order" target="redis"><mxGeometry relative="1" as="geometry"/></mxCell><mxCell id="e5" style="edgeStyle=orthogonalEdgeStyle;rounded=1;strokeColor=#10b981;strokeWidth=2;" edge="1" parent="1" source="order" target="db"><mxGeometry relative="1" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`
  },
  {
    title: 'Human Body Biological Systems',
    xml: `<mxfile host="app.diagrams.net"><diagram id="anatomy" name="Anatomy"><mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="skel" value="Skeletal System" style="swimlane;fillColor=#eff6ff;strokeColor=#3b82f6;dashed=1;" vertex="1" parent="1"><mxGeometry x="40" y="40" width="220" height="240" as="geometry"/></mxCell><mxCell id="skull" value="Skull &amp; Cranium" style="rounded=1;fillColor=#dbeafe;strokeColor=#2563eb;" vertex="1" parent="skel"><mxGeometry x="25" y="45" width="170" height="50" as="geometry"/></mxCell><mxCell id="spine" value="Spine &amp; Vertebrae" style="rounded=1;fillColor=#dbeafe;strokeColor=#2563eb;" vertex="1" parent="skel"><mxGeometry x="25" y="110" width="170" height="50" as="geometry"/></mxCell><mxCell id="ribs" value="Ribcage &amp; Femur" style="rounded=1;fillColor=#dbeafe;strokeColor=#2563eb;" vertex="1" parent="skel"><mxGeometry x="25" y="175" width="170" height="50" as="geometry"/></mxCell><mxCell id="nerv" value="Nervous System" style="swimlane;fillColor=#faf5ff;strokeColor=#a855f7;dashed=1;" vertex="1" parent="1"><mxGeometry x="300" y="40" width="220" height="240" as="geometry"/></mxCell><mxCell id="brain" value="Brain &amp; Pituitary" style="rounded=1;fillColor=#f3e8ff;strokeColor=#9333ea;" vertex="1" parent="nerv"><mxGeometry x="25" y="45" width="170" height="50" as="geometry"/></mxCell><mxCell id="cord" value="Spinal Cord" style="rounded=1;fillColor=#f3e8ff;strokeColor=#9333ea;" vertex="1" parent="nerv"><mxGeometry x="25" y="110" width="170" height="50" as="geometry"/></mxCell><mxCell id="periph" value="Peripheral Nerves" style="rounded=1;fillColor=#f3e8ff;strokeColor=#9333ea;" vertex="1" parent="nerv"><mxGeometry x="25" y="175" width="170" height="50" as="geometry"/></mxCell><mxCell id="circ" value="Circulatory &amp; Respiratory" style="swimlane;fillColor=#fff1f2;strokeColor=#f43f5e;dashed=1;" vertex="1" parent="1"><mxGeometry x="560" y="40" width="220" height="240" as="geometry"/></mxCell><mxCell id="heart" value="Heart &amp; Arteries" style="rounded=1;fillColor=#ffe4e6;strokeColor=#e11d48;" vertex="1" parent="circ"><mxGeometry x="25" y="45" width="170" height="50" as="geometry"/></mxCell><mxCell id="lungs" value="Lungs &amp; Trachea" style="rounded=1;fillColor=#ffe4e6;strokeColor=#e11d48;" vertex="1" parent="circ"><mxGeometry x="25" y="110" width="170" height="50" as="geometry"/></mxCell><mxCell id="blood" value="Blood Circulation" style="rounded=1;fillColor=#ffe4e6;strokeColor=#e11d48;" vertex="1" parent="circ"><mxGeometry x="25" y="175" width="170" height="50" as="geometry"/></mxCell><mxCell id="ea1" style="edgeStyle=orthogonalEdgeStyle;rounded=1;strokeColor=#8b5cf6;strokeWidth=2;" edge="1" parent="1" source="skull" target="brain"><mxGeometry relative="1" as="geometry"/></mxCell><mxCell id="ea2" style="edgeStyle=orthogonalEdgeStyle;rounded=1;strokeColor=#8b5cf6;strokeWidth=2;" edge="1" parent="1" source="spine" target="cord"><mxGeometry relative="1" as="geometry"/></mxCell><mxCell id="ea3" style="edgeStyle=orthogonalEdgeStyle;rounded=1;strokeColor=#f43f5e;strokeWidth=2;" edge="1" parent="1" source="cord" target="heart"><mxGeometry relative="1" as="geometry"/></mxCell><mxCell id="ea4" style="edgeStyle=orthogonalEdgeStyle;rounded=1;strokeColor=#f43f5e;strokeWidth=2;" edge="1" parent="1" source="lungs" target="heart"><mxGeometry relative="1" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`
  }
];

export const PrecisionArchitectureCanvas: React.FC<PrecisionArchitectureCanvasProps> = ({
  xml,
  diagramTitle = 'System Architecture',
  isDark = false,
  onXmlUpdated,
  onSwitchToDrawio,
  onDeepenArchitecture,
  collaboratorCursors = [],
  onCursorMove
}) => {
  const [compiled, setCompiled] = useState<CompiledArchitecture | null>(null);
  const [isCompiling, setIsCompiling] = useState(false);
  const [isAligning, setIsAligning] = useState(false);

  const handleClarifyLayout = async () => {
    if (!xml || isAligning) return;
    setIsAligning(true);
    try {
      const res = await applyElkLayoutToXml(xml, {
        algorithm: 'layered',
        direction: 'RIGHT',
        nodeSpacing: 70,
        layerSpacing: 110
      });
      if (res.success && res.xml && onXmlUpdated) {
        onXmlUpdated(res.xml);
      }
    } catch (e) {
      console.warn('Failed to clarify layout:', e);
    } finally {
      setIsAligning(false);
    }
  };
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 40, y: 40 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [animateTraffic, setAnimateTraffic] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [isChaosMode, setIsChaosMode] = useState(false);
  const [killedNodeIds, setKilledNodeIds] = useState<Set<string>>(new Set());
  const [simulatedQps, setSimulatedQps] = useState<number>(5000);

  const containerRef = useRef<HTMLDivElement>(null);

  // Compile XML to high-density multi-route architecture
  useEffect(() => {
    if (!xml) {
      setCompiled(null);
      return;
    }

    let isMounted = true;
    setIsCompiling(true);

    recompileXmlWithMultiRoutePrecision(xml)
      .then((res) => {
        if (isMounted) {
          setCompiled(res);
          setIsCompiling(false);
        }
      })
      .catch((err) => {
        console.error('Multi-route compilation failed:', err);
        if (isMounted) setIsCompiling(false);
      });

    return () => {
      isMounted = false;
    };
  }, [xml]);

  // Center / Fit diagram in canvas view
  const handleFitToScreen = useCallback(() => {
    if (!compiled || !containerRef.current) return;
    const { clientWidth, clientHeight } = containerRef.current;
    if (clientWidth <= 0 || clientHeight <= 0) {
      requestAnimationFrame(() => handleFitToScreen());
      return;
    }

    const padding = 60;
    const targetW = Math.max(compiled.width, 400);
    const targetH = Math.max(compiled.height, 300);

    const scaleX = (clientWidth - padding * 2) / targetW;
    const scaleY = (clientHeight - padding * 2) / targetH;
    const fitZoom = Math.max(0.4, Math.min(1.05, Math.min(scaleX, scaleY)));

    setZoom(fitZoom);
    setPan({
      x: Math.max(30, (clientWidth - compiled.width * fitZoom) / 2),
      y: Math.max(30, (clientHeight - compiled.height * fitZoom) / 2)
    });
  }, [compiled]);

  // Auto-fit on initial load
  useEffect(() => {
    if (compiled) {
      handleFitToScreen();
    }
  }, [compiled, handleFitToScreen]);

  // Focal Center Zoom for UI Buttons (+ / -)
  const handleZoomBy = (factor: number) => {
    if (!containerRef.current) return;
    const { clientWidth, clientHeight } = containerRef.current;
    const centerX = clientWidth / 2;
    const centerY = clientHeight / 2;

    setZoom((prevZoom) => {
      const nextZoom = Math.max(0.15, Math.min(4.0, prevZoom * factor));
      if (nextZoom === prevZoom) return prevZoom;

      setPan((prevPan) => ({
        x: centerX - (centerX - prevPan.x) * (nextZoom / prevZoom),
        y: centerY - (centerY - prevPan.y) * (nextZoom / prevZoom)
      }));

      return nextZoom;
    });
  };

  // Native Non-Passive Wheel & Trackpad Pinch-to-Zoom Listener
  // IMPORTANT: React synthetic onWheel uses passive listeners by default, causing
  // browser page zoom (Ctrl+Wheel / trackpad pinch) to bypass e.preventDefault().
  // Using an explicit non-passive native listener guarantees ONLY the canvas zooms.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const rect = container.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      // Trackpad pinch-to-zoom (dispatches wheel with ctrlKey: true) or Ctrl+MouseWheel
      if (e.ctrlKey || e.metaKey) {
        const zoomDelta = -e.deltaY * 0.01;
        const factor = Math.exp(zoomDelta);

        setZoom((prevZoom) => {
          const nextZoom = Math.max(0.15, Math.min(4.0, prevZoom * factor));
          if (nextZoom === prevZoom) return prevZoom;

          setPan((prevPan) => ({
            x: mouseX - (mouseX - prevPan.x) * (nextZoom / prevZoom),
            y: mouseY - (mouseY - prevPan.y) * (nextZoom / prevZoom)
          }));

          return nextZoom;
        });
      } else if (e.shiftKey) {
        // Shift + Wheel = Horizontal Pan
        setPan((prevPan) => ({
          x: prevPan.x - e.deltaY - e.deltaX,
          y: prevPan.y
        }));
      } else if (Math.abs(e.deltaX) > 1 && Math.abs(e.deltaY) < 10) {
        // Two-finger horizontal trackpad swipe
        setPan((prevPan) => ({
          x: prevPan.x - e.deltaX,
          y: prevPan.y
        }));
      } else {
        // Standard mouse wheel: Smooth focal zoom into the cursor location
        const factor = e.deltaY < 0 ? 1.1 : 0.9;

        setZoom((prevZoom) => {
          const nextZoom = Math.max(0.15, Math.min(4.0, prevZoom * factor));
          if (nextZoom === prevZoom) return prevZoom;

          setPan((prevPan) => ({
            x: mouseX - (mouseX - prevPan.x) * (nextZoom / prevZoom),
            y: mouseY - (mouseY - prevPan.y) * (nextZoom / prevZoom)
          }));

          return nextZoom;
        });
      }
    };

    container.addEventListener('wheel', onNativeWheel, { passive: false });

    // Global guard: If user scrolls with Ctrl over the canvas container, block browser page zoom
    const onWindowWheelGuard = (e: WheelEvent) => {
      if (e.ctrlKey) {
        const target = e.target as HTMLElement | null;
        if (target && container.contains(target)) {
          e.preventDefault();
        }
      }
    };
    window.addEventListener('wheel', onWindowWheelGuard, { passive: false });

    return () => {
      container.removeEventListener('wheel', onNativeWheel);
      window.removeEventListener('wheel', onWindowWheelGuard);
    };
  }, []);

  // Canvas Pan Handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.target === containerRef.current || (e.target as HTMLElement).tagName === 'svg') {
      setIsDragging(true);
      setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
      setSelectedNodeId(null);
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y
      });
    }
    if (onCursorMove && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const diagX = Math.round((e.clientX - rect.left - pan.x) / zoom);
      const diagY = Math.round((e.clientY - rect.top - pan.y) / zoom);
      onCursorMove(diagX, diagY);
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Stencil Palette Node & Edge Injection
  const injectStencilIntoXml = (stencil: ArchitectureStencil, dropCoords?: { x: number; y: number }) => {
    const targetX = dropCoords ? Math.round(dropCoords.x) : Math.round(((containerRef.current?.clientWidth || 800) / 2 - pan.x) / zoom);
    const targetY = dropCoords ? Math.round(dropCoords.y) : Math.round(((containerRef.current?.clientHeight || 600) / 2 - pan.y) / zoom);
    const nodeId = `node_${Date.now()}`;

    let currentWorkingXml = xml;
    if (!currentWorkingXml || !currentWorkingXml.includes('<root>')) {
      currentWorkingXml = `<mxfile host="app.diagrams.net"><diagram id="diag" name="System Architecture"><mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/></root></mxGraphModel></diagram></mxfile>`;
    }

    const newNodeXml = `<mxCell id="${nodeId}" value="${stencil.name}" style="${stencil.style}" vertex="1" parent="1"><mxGeometry x="${targetX}" y="${targetY}" width="${stencil.defaultWidth}" height="${stencil.defaultHeight}" as="geometry"/></mxCell>`;

    let newEdgeXml = '';
    if (selectedNodeId) {
      const edgeId = `edge_${Date.now()}`;
      newEdgeXml = `<mxCell id="${edgeId}" style="edgeStyle=orthogonalEdgeStyle;rounded=1;strokeColor=#0284c7;strokeWidth=2;" edge="1" parent="1" source="${selectedNodeId}" target="${nodeId}"><mxGeometry relative="1" as="geometry"/></mxCell>`;
    }

    const rootCloseIdx = currentWorkingXml.lastIndexOf('</root>');
    if (rootCloseIdx !== -1) {
      const updatedXml = currentWorkingXml.slice(0, rootCloseIdx) + newNodeXml + newEdgeXml + currentWorkingXml.slice(rootCloseIdx);
      onXmlUpdated?.(updatedXml);
      setSelectedNodeId(nodeId);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const data = e.dataTransfer.getData('application/json');
    if (!data) return;
    try {
      const stencil: ArchitectureStencil = JSON.parse(data);
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;
      const diagramX = (screenX - pan.x) / zoom;
      const diagramY = (screenY - pan.y) / zoom;
      injectStencilIntoXml(stencil, { x: diagramX, y: diagramY });
    } catch (err) {
      console.error('Failed to parse dropped stencil:', err);
    }
  };

  // Identify connected nodes & routes for dependency tracing
  const activeNetwork = useMemo(() => {
    if (!selectedNodeId || !compiled) return null;

    const upstreamNodes = new Set<string>();
    const downstreamNodes = new Set<string>();
    const activeRouteIds = new Set<string>();

    compiled.routes.forEach((r) => {
      if (r.from === selectedNodeId) {
        downstreamNodes.add(r.to);
        activeRouteIds.add(r.id);
      }
      if (r.to === selectedNodeId) {
        upstreamNodes.add(r.from);
        activeRouteIds.add(r.id);
      }
    });

    return {
      selectedId: selectedNodeId,
      upstreamNodes,
      downstreamNodes,
      activeRouteIds
    };
  }, [selectedNodeId, compiled]);

  // Chaos Simulation Graph Reachability Analysis
  const chaosNetworkState = useMemo(() => {
    if (!compiled || killedNodeIds.size === 0) {
      return { isolatedNodeIds: new Set<string>(), severedRouteIds: new Set<string>() };
    }

    const isolated = new Set<string>();
    const severedRoutes = new Set<string>();

    // Sever all routes connected to dead nodes
    compiled.routes.forEach((r) => {
      if (killedNodeIds.has(r.from) || killedNodeIds.has(r.to)) {
        severedRoutes.add(r.id);
      }
    });

    // Directed adjacency with alive edges only
    const adj = new Map<string, string[]>();
    compiled.nodes.forEach((n) => adj.set(n.id, []));
    compiled.routes.forEach((r) => {
      if (!severedRoutes.has(r.id)) {
        adj.get(r.from)?.push(r.to);
      }
    });

    // BFS from root/client/gateway nodes
    const rootCandidates = compiled.nodes.filter(
      (n) => (n.category === 'client' || n.category === 'gateway') && !killedNodeIds.has(n.id)
    );
    const queue = rootCandidates.map((n) => n.id);
    const reachable = new Set<string>(queue);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const nexts = adj.get(curr) || [];
      for (const next of nexts) {
        if (!reachable.has(next) && !killedNodeIds.has(next)) {
          reachable.add(next);
          queue.push(next);
        }
      }
    }

    // Nodes that were reachable but now lost connectivity
    compiled.nodes.forEach((n) => {
      if (!killedNodeIds.has(n.id) && !reachable.has(n.id) && n.category !== 'client') {
        isolated.add(n.id);
      }
    });

    return { isolatedNodeIds: isolated, severedRouteIds: severedRoutes };
  }, [compiled, killedNodeIds]);

  // Dynamic Real-Time Cloud Cost Calculation
  const estimatedMonthlyCost = useMemo(() => {
    if (!compiled) return 0;
    let total = 0;
    compiled.nodes.forEach((n) => {
      if (n.category === 'database') total += 360;
      else if (n.category === 'cache') total += 140;
      else if (n.category === 'gateway') total += 45;
      else if (n.category === 'storage') total += 25;
      else if (n.category !== 'client') total += 70;
    });
    // Egress bandwidth based on simulated QPS
    total += Math.round((compiled.routes.length * simulatedQps * 0.00008) * 30);
    return total;
  }, [compiled, simulatedQps]);

  const getNodeIcon = (node: CompiledNode) => {
    const l = (node.label + ' ' + (node.category || '')).toLowerCase();
    if (/brain|nerv|cranial|pituitary/i.test(l)) {
      return <Radio className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />;
    }
    if (/heart|blood|arter|vein|cardio/i.test(l)) {
      return <Activity className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />;
    }
    if (/bone|skull|spine|femur|rib|skelet/i.test(l)) {
      return <ShieldCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />;
    }
    if (/muscle|bicep|quad/i.test(l)) {
      return <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />;
    }
    if (/stomach|liver|digest|intestin/i.test(l)) {
      return <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />;
    }
    if (/lung|respir|trachea|diaphragm/i.test(l)) {
      return <Cloud className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />;
    }

    switch (node.category) {
      case 'client':
        return <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />;
      case 'gateway':
        return <Radio className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />;
      case 'database':
      case 'cache':
        return <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />;
      case 'cloud':
        return <Cloud className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />;
      case 'security':
        return <ShieldCheck className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />;
      case 'compute':
      case 'microservice':
      default:
        return <Cpu className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />;
    }
  };

  const handleExportSvg = () => {
    if (!xml) return;
    const svg = exportDiagramToSvg(xml, diagramTitle);
    downloadSvgFile(svg, `${diagramTitle.toLowerCase().replace(/\s+/g, '-')}-precision.svg`);
  };

  const handleCopyXml = async () => {
    if (!compiled?.rawXml) return;
    await navigator.clipboard.writeText(compiled.rawXml);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className={`relative w-full h-full overflow-hidden select-none cursor-grab active:cursor-grabbing transition-colors ${
        isDark ? 'bg-[#09090b] text-zinc-100' : 'bg-slate-50 text-slate-800'
      }`}
    >
      {/* Background Dot Grid */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-40">
        <defs>
          <pattern
            id="precision-grid-dots"
            width={24 * zoom}
            height={24 * zoom}
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${pan.x % (24 * zoom)}, ${pan.y % (24 * zoom)})`}
          >
            <circle cx="2" cy="2" r="1" fill={isDark ? '#3f3f46' : '#94a3b8'} />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#precision-grid-dots)" />
      </svg>

      {/* Floating Canvas Top Bar Controls */}
      <div className="absolute top-4 left-4 right-4 z-20 flex items-center justify-between pointer-events-none gap-3">
        {/* Left: Architecture Stats & Search */}
        <div className="flex items-center gap-2 pointer-events-auto bg-white/90 dark:bg-[#18181b]/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 shadow-md">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 pr-2 border-r border-slate-200 dark:border-zinc-800">
            {isCompiling ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-500" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
            )}
            <span>Precision Multi-Route Canvas</span>
          </div>

          {compiled && (
            <div className="hidden sm:flex items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-zinc-400">
              <span>{compiled.nodes.length} Services</span>
              <span>•</span>
              <span>{compiled.routes.length} Orthogonal Routes</span>
              {compiled.containers.length > 0 && (
                <>
                  <span>•</span>
                  <span>{compiled.containers.length} Zones</span>
                </>
              )}
            </div>
          )}

          {/* Search bar */}
          <div className="relative flex items-center ml-1">
            <Search className="w-3 h-3 text-slate-400 absolute left-2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search components..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-7 pr-2 py-0.5 text-[11px] rounded-lg bg-slate-100 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-cyan-500 text-slate-700 dark:text-zinc-200 w-32 md:w-44"
            />
          </div>
        </div>

        {/* Right: View & Export Action Buttons */}
        <div className="flex items-center gap-1.5 pointer-events-auto bg-white/90 dark:bg-[#18181b]/90 backdrop-blur-md p-1 rounded-xl border border-slate-200 dark:border-zinc-800 shadow-md">
          {/* Estimated Cloud Cost Pill */}
          {compiled && (
            <div
              className="hidden sm:flex items-center gap-1 px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-emerald-600 dark:text-emerald-400 font-mono text-[11px] font-bold"
              title="Real-Time Cloud Cost Estimate (AWS Multi-AZ + Compute + Egress)"
            >
              <span>${estimatedMonthlyCost.toLocaleString()}/mo</span>
            </div>
          )}

          {/* Animated Traffic Toggle & Speed */}
          <div className="flex items-center bg-slate-100 dark:bg-zinc-800/60 rounded-lg p-0.5 border border-slate-200 dark:border-zinc-700/60">
            <button
              onClick={() => setAnimateTraffic((prev) => !prev)}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium transition ${
                animateTraffic
                  ? 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 font-semibold'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
              }`}
              title="Toggle Live Data-Flow Traffic Animation"
            >
              <Activity className={`w-3.5 h-3.5 ${animateTraffic ? 'animate-pulse text-cyan-500' : ''}`} />
              <span className="text-[11px]">Traffic</span>
            </button>
            {animateTraffic && (
              <select
                value={simulatedQps}
                onChange={(e) => setSimulatedQps(Number(e.target.value))}
                className="bg-transparent text-[10px] font-mono text-cyan-700 dark:text-cyan-300 border-none outline-none pr-1 pl-0.5 cursor-pointer"
                title="Simulated Request Concurrency (QPS)"
              >
                <option value={1000} className="bg-slate-900 text-white">1k QPS</option>
                <option value={5000} className="bg-slate-900 text-white">5k QPS</option>
                <option value={15000} className="bg-slate-900 text-white">15k QPS</option>
                <option value={50000} className="bg-slate-900 text-white">50k QPS (Stress)</option>
              </select>
            )}
          </div>

          {/* Chaos Simulator Toggle */}
          <button
            onClick={() => {
              setIsChaosMode((prev) => !prev);
              if (isChaosMode) setKilledNodeIds(new Set());
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
              isChaosMode
                ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/40 shadow-sm'
                : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
            }`}
            title="Toggle Chaos Simulator (Click nodes to simulate outage and blast radius)"
          >
            <Radio className={`w-3.5 h-3.5 ${isChaosMode ? 'text-rose-500 animate-ping' : 'text-amber-500'}`} />
            <span className="text-[11px]">{isChaosMode ? 'Chaos ON' : 'Chaos Sim'}</span>
          </button>

          <div className="h-4 w-px bg-slate-200 dark:bg-zinc-800 mx-0.5" />

          {/* Zoom controls */}
          <button
            onClick={() => handleZoomBy(1.2)}
            className="p-1.5 rounded-lg text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <span className="text-[10px] font-mono font-semibold px-1 text-slate-500 dark:text-zinc-400 min-w-[36px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => handleZoomBy(1 / 1.2)}
            className="p-1.5 rounded-lg text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleFitToScreen}
            className="p-1.5 rounded-lg text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
            title="Fit to Canvas"
          >
            <Maximize className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-slate-200 dark:bg-zinc-800 mx-0.5" />

          {/* Clarify & Auto-Align Layout */}
          <button
            onClick={handleClarifyLayout}
            disabled={isAligning}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition disabled:opacity-50 cursor-pointer"
            title="Auto-align and organize layout with collision-free spacing"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span className="hidden lg:inline text-[11px]">{isAligning ? 'Aligning...' : 'Clarify Layout'}</span>
          </button>

          {/* Deepen Architecture to Enterprise */}
          {onDeepenArchitecture && (
            <button
              onClick={onDeepenArchitecture}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-gradient-to-r from-purple-600/15 to-indigo-600/15 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-600/25 border border-indigo-500/30 transition shadow-xs cursor-pointer"
              title="Deepen this architecture with enterprise VPC, subnets, event mesh, caching, and replicas"
            >
              <Layers className="w-3.5 h-3.5 text-indigo-500" />
              <span className="hidden sm:inline text-[11px] font-semibold">Deepen Enterprise</span>
            </button>
          )}

          <div className="h-4 w-px bg-slate-200 dark:bg-zinc-800 mx-0.5" />

          {/* Export SVG */}
          <button
            onClick={handleExportSvg}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
            title="Export Clean Vector SVG"
          >
            <Download className="w-3.5 h-3.5 text-cyan-500" />
            <span className="hidden lg:inline text-[11px]">Export SVG</span>
          </button>

          {/* Copy XML */}
          <button
            onClick={handleCopyXml}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
            title="Copy Draw.io XML"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <FileCode className="w-3.5 h-3.5 text-indigo-500" />}
            <span className="hidden lg:inline text-[11px]">{copied ? 'Copied!' : 'Copy XML'}</span>
          </button>

          {/* Switch to Draw.io if requested */}
          {onSwitchToDrawio && (
            <button
              onClick={onSwitchToDrawio}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[#0071e3] hover:bg-[#0077ed] text-white transition shadow-sm ml-1"
              title="Open in Draw.io Editor"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="text-[11px]">Draw.io Mode</span>
            </button>
          )}
        </div>
      </div>

      {/* Floating Chaos Simulator Status HUD */}
      {isChaosMode && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-2 bg-slate-900/95 border border-rose-500/50 rounded-xl shadow-2xl backdrop-blur-md text-xs text-slate-200 pointer-events-auto">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
            <span className="font-bold text-rose-400">Chaos Testing:</span>
            <span>Click any component to trigger an outage</span>
          </div>
          {killedNodeIds.size > 0 && (
            <div className="flex items-center gap-2 border-l border-slate-700 pl-3">
              <span className="font-semibold text-rose-400">{killedNodeIds.size} Failed</span>
              <span>•</span>
              <span className="font-semibold text-amber-400">{chaosNetworkState.isolatedNodeIds.size} Severed</span>
              <button
                onClick={() => setKilledNodeIds(new Set())}
                className="ml-2 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold border border-slate-700 transition"
              >
                Reset All
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Vector Rendering Surface */}
      <div
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
          transition: isDragging ? 'none' : 'transform 0.08s ease-out',
          width: compiled?.width || 1200,
          height: compiled?.height || 800
        }}
        className="absolute top-0 left-0"
      >
        {compiled && (
          <svg
            width={compiled.width}
            height={compiled.height}
            className="overflow-visible"
            style={{ width: compiled.width, height: compiled.height }}
          >
            <defs>
              {/* Arrowhead marker */}
              <marker
                id="precision-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#475569" />
              </marker>

              {/* Highlight active arrowhead marker */}
              <marker
                id="precision-arrow-active"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#06b6d4" />
              </marker>

              {/* Glowing filter */}
              <filter id="glow-active" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Render Compound Container Boundaries (VPCs, Subnets, Clusters) */}
            {compiled.containers.map((c) => (
              <g key={c.id}>
                <rect
                  x={c.x}
                  y={c.y}
                  width={c.width}
                  height={c.height}
                  rx="10"
                  ry="10"
                  fill={isDark ? '#18181b' : '#f8fafc'}
                  stroke={isDark ? '#3b82f6' : '#60a5fa'}
                  strokeWidth="1.5"
                  strokeDasharray="5,5"
                  className="transition-colors"
                />
                <rect
                  x={c.x}
                  y={c.y}
                  width={c.width}
                  height="28"
                  rx="10"
                  ry="10"
                  fill={isDark ? '#1e3a8a' : '#dbeafe'}
                  className="opacity-70"
                />
                <text
                  x={c.x + 14}
                  y={c.y + 18}
                  fill={isDark ? '#93c5fd' : '#1e40af'}
                  fontSize="11"
                  fontWeight="bold"
                  fontFamily="sans-serif"
                >
                  {c.label}
                </text>
              </g>
            ))}

            {/* Render Orthogonal Lines */}
            {compiled.routes.map((route) => {
              const isSevered = chaosNetworkState.severedRouteIds.has(route.id);
              const isActive = activeNetwork ? activeNetwork.activeRouteIds.has(route.id) : false;
              const isDimmed = isSevered ? false : activeNetwork ? !isActive : false;

              const strokeColor = isSevered
                ? '#ef4444'
                : isActive
                ? '#06b6d4'
                : isDark
                ? '#52525b'
                : '#64748b';

              const strokeWidth = isSevered ? 2.5 : isActive ? 2.5 : 1.75;
              const animSpeed = `${Math.max(0.65, (60000 / simulatedQps) * 0.22).toFixed(2)}s`;

              return (
                <g key={route.id} className="transition-opacity duration-200" opacity={isDimmed ? 0.2 : 1}>
                  {/* Invisible broad hitbox for easy edge hover */}
                  <path
                    d={route.pathData}
                    fill="none"
                    stroke="transparent"
                    strokeWidth="14"
                    className="cursor-pointer"
                  />

                  {/* Main Orthogonal Line */}
                  <path
                    d={route.pathData}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    strokeDasharray={isSevered ? '4,4' : route.style === 'dashed' ? '5,4' : 'none'}
                    markerEnd={isActive ? 'url(#precision-arrow-active)' : 'url(#precision-arrow)'}
                    className="transition-all"
                  />

                  {/* Animated Traffic Packet Dots (Suppressed when severed) */}
                  {animateTraffic && !isDimmed && !isSevered && (
                    <>
                      <circle r="3.5" fill={isActive ? '#06b6d4' : '#38bdf8'}>
                        <animateMotion
                          path={route.pathData}
                          dur={animSpeed}
                          repeatCount="indefinite"
                        />
                      </circle>
                      {simulatedQps >= 5000 && (
                        <circle r="2.5" fill={isActive ? '#22d3ee' : '#7dd3fc'} opacity="0.8">
                          <animateMotion
                            path={route.pathData}
                            dur={animSpeed}
                            begin="-0.4s"
                            repeatCount="indefinite"
                          />
                        </circle>
                      )}
                    </>
                  )}

                  {/* Route Protocol Badge */}
                  {route.label && route.labelPosition && (
                    <g transform={`translate(${route.labelPosition.x}, ${route.labelPosition.y})`}>
                      <rect
                        x="-45"
                        y="-10"
                        width="90"
                        height="20"
                        rx="4"
                        ry="4"
                        fill={isDark ? '#27272a' : '#ffffff'}
                        stroke={isSevered ? '#ef4444' : isActive ? '#06b6d4' : isDark ? '#3f3f46' : '#cbd5e1'}
                        strokeWidth="1"
                        className="shadow-sm"
                      />
                      <text
                        x="0"
                        y="3"
                        textAnchor="middle"
                        fill={isSevered ? '#ef4444' : isActive ? '#06b6d4' : isDark ? '#d4d4d8' : '#475569'}
                        fontSize="9.5"
                        fontWeight="600"
                        fontFamily="sans-serif"
                      >
                        {isSevered ? 'SEVERED' : route.label.length > 14 ? `${route.label.slice(0, 13)}…` : route.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Render Node Cards */}
            {compiled.nodes.map((node) => {
              const styles = getCategoryStyles(node.category);
              const isKilled = killedNodeIds.has(node.id);
              const isIsolated = chaosNetworkState.isolatedNodeIds.has(node.id);
              const isSelected = selectedNodeId === node.id;
              const isConnected = activeNetwork
                ? activeNetwork.upstreamNodes.has(node.id) || activeNetwork.downstreamNodes.has(node.id)
                : false;
              const isDimmed = activeNetwork ? !isSelected && !isConnected : false;

              const isMatch = searchQuery.trim()
                ? (node.label + ' ' + (node.sublabel || '')).toLowerCase().includes(searchQuery.toLowerCase())
                : true;

              let nodeFill = isDark ? '#18181b' : node.fillColor || styles.fill;
              let nodeStroke = isSelected ? '#06b6d4' : isDark ? '#27272a' : node.strokeColor || styles.stroke;
              let nodeStrokeWidth = isSelected ? 2.5 : 1.5;

              if (isKilled) {
                nodeFill = isDark ? '#450a0a' : '#fee2e2';
                nodeStroke = '#ef4444';
                nodeStrokeWidth = 3;
              } else if (isIsolated) {
                nodeFill = isDark ? '#27272a' : '#f1f5f9';
                nodeStroke = '#f59e0b';
                nodeStrokeWidth = 2;
              }

              const nodeOpacity = isKilled ? 1 : isIsolated ? 0.35 : isDimmed || !isMatch ? 0.25 : 1;

              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isChaosMode) {
                      setKilledNodeIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(node.id)) next.delete(node.id);
                        else next.add(node.id);
                        return next;
                      });
                      return;
                    }
                    setSelectedNodeId((prev) => (prev === node.id ? null : node.id));
                  }}
                  className="cursor-pointer transition-all duration-150"
                  opacity={nodeOpacity}
                  filter={isSelected ? 'url(#glow-active)' : undefined}
                >
                  {/* Card Background Rect */}
                  <rect
                    width={node.width}
                    height={node.height}
                    rx="10"
                    ry="10"
                    fill={nodeFill}
                    stroke={nodeStroke}
                    strokeWidth={nodeStrokeWidth}
                    strokeDasharray={isIsolated ? '4,4' : 'none'}
                    className="shadow-sm hover:shadow-md transition-all"
                  />

                  {/* Header Category Ribbon (Cloud infra only, not generic) */}
                  {!node.isGeneric && (
                    <>
                      <rect
                        x="0"
                        y="0"
                        width={node.width}
                        height="22"
                        rx="10"
                        ry="10"
                        fill={isDark ? '#27272a' : styles.iconBg}
                        className="opacity-75"
                      />
                      <rect
                        x="0"
                        y="12"
                        width={node.width}
                        height="10"
                        fill={isDark ? '#27272a' : styles.iconBg}
                        className="opacity-75"
                      />
                      <text
                        x="12"
                        y="15"
                        fill={isDark ? '#a1a1aa' : styles.textColor}
                        fontSize="9"
                        fontWeight="bold"
                        letterSpacing="0.5"
                        fontFamily="sans-serif"
                        style={{ textTransform: 'uppercase' }}
                      >
                        {styles.badge}
                      </text>
                    </>
                  )}

                  {/* Live Status Indicator Pulse */}
                  <circle
                    cx={node.width - 14}
                    cy={node.isGeneric ? 14 : 11}
                    r={isKilled ? 4 : 3}
                    fill={isKilled ? '#ef4444' : isIsolated ? '#f59e0b' : '#10b981'}
                    className={isKilled ? 'animate-pulse' : undefined}
                  />

                  {/* Outage status text if killed or isolated */}
                  {isKilled && (
                    <text
                      x={node.width / 2}
                      y={node.height - 8}
                      textAnchor="middle"
                      fill="#ef4444"
                      fontSize="9"
                      fontWeight="bold"
                      fontFamily="sans-serif"
                    >
                      [OUTAGE: FAILED]
                    </text>
                  )}
                  {isIsolated && !isKilled && (
                    <text
                      x={node.width / 2}
                      y={node.height - 8}
                      textAnchor="middle"
                      fill="#d97706"
                      fontSize="9"
                      fontWeight="bold"
                      fontFamily="sans-serif"
                    >
                      [SEVERED]
                    </text>
                  )}

                  {/* Node Title */}
                  <text
                    x="12"
                    y={node.isGeneric ? 35 : 45}
                    fill={isDark ? '#f4f4f5' : '#0f172a'}
                    fontSize="12.5"
                    fontWeight="bold"
                    fontFamily="sans-serif"
                  >
                    {node.label.length > 24 ? `${node.label.slice(0, 22)}…` : node.label}
                  </text>

                  {/* Node Subtitle / Meta */}
                  <text
                    x="12"
                    y={node.isGeneric ? 52 : 64}
                    fill={isDark ? '#71717a' : '#64748b'}
                    fontSize="10"
                    fontFamily="sans-serif"
                  >
                    {node.sublabel || (node.isGeneric ? 'Component Node' : `${node.category} service tier`)}
                  </text>

                  {/* Port Connection Dots (North, South, East, West) */}
                  <circle cx={node.width / 2} cy="0" r="3" fill={node.strokeColor || styles.stroke} opacity="0.6" />
                  <circle cx={node.width / 2} cy={node.height} r="3" fill={node.strokeColor || styles.stroke} opacity="0.6" />
                  <circle cx="0" cy={node.height / 2} r="3" fill={node.strokeColor || styles.stroke} opacity="0.6" />
                  <circle cx={node.width} cy={node.height / 2} r="3" fill={node.strokeColor || styles.stroke} opacity="0.6" />
                </g>
              );
            })}

            {/* Live Multiplayer Collaborator Cursors */}
            {collaboratorCursors && collaboratorCursors.map((cursor) => (
              <g
                key={cursor.id}
                transform={`translate(${cursor.x}, ${cursor.y})`}
                className="pointer-events-none transition-transform duration-75"
              >
                <path
                  d="M0,0 L0,16 L4.5,12 L9,20 L12,18 L7.5,10.5 L13,10.5 Z"
                  fill={cursor.color}
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
                <g transform="translate(14, 14)">
                  <rect
                    rx="4"
                    ry="4"
                    x="0"
                    y="-12"
                    width={cursor.name.length * 7 + 14}
                    height="18"
                    fill={cursor.color}
                    opacity="0.95"
                  />
                  <text
                    x="7"
                    y="1"
                    fill="#ffffff"
                    fontSize="10"
                    fontWeight="bold"
                    fontFamily="sans-serif"
                  >
                    {cursor.name}
                  </text>
                </g>
              </g>
            ))}
          </svg>
        )}
      </div>

      {/* Empty Canvas Guided Starter View */}
      {!compiled && !isCompiling && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 z-10 pointer-events-none">
          <div className="pointer-events-auto max-w-lg w-full bg-white/95 dark:bg-[#18181b]/95 backdrop-blur-xl border border-slate-200 dark:border-zinc-800 rounded-3xl p-8 shadow-2xl text-center animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 mx-auto mb-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-500">
              <Sparkles className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-zinc-100 mb-1.5">
              Precision Multi-Route Canvas
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mb-6 leading-relaxed">
              Deterministic Manhattan orthogonal routing, automated collision prevention, and live data flow simulation. Type any prompt in the assistant or launch a starter:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
              <button
                onClick={() => onXmlUpdated?.(STARTER_TEMPLATES[0].xml)}
                className="p-3.5 rounded-2xl bg-slate-50 hover:bg-cyan-500/5 dark:bg-zinc-800/60 dark:hover:bg-cyan-500/10 border border-slate-200 dark:border-zinc-700/80 hover:border-cyan-500/40 transition group"
              >
                <div className="flex items-center gap-2 mb-1 font-semibold text-xs text-slate-800 dark:text-zinc-200 group-hover:text-cyan-500 transition">
                  <Cpu className="w-3.5 h-3.5 text-cyan-500" />
                  <span>Cloud Microservices</span>
                </div>
                <p className="text-[10px] text-slate-500 dark:text-zinc-400 leading-normal">
                  ALB Gateway, Auth &amp; Orders, Redis, Postgres
                </p>
              </button>

              <button
                onClick={() => onXmlUpdated?.(STARTER_TEMPLATES[1].xml)}
                className="p-3.5 rounded-2xl bg-slate-50 hover:bg-rose-500/5 dark:bg-zinc-800/60 dark:hover:bg-rose-500/10 border border-slate-200 dark:border-zinc-700/80 hover:border-rose-500/40 transition group"
              >
                <div className="flex items-center gap-2 mb-1 font-semibold text-xs text-slate-800 dark:text-zinc-200 group-hover:text-rose-500 transition">
                  <Activity className="w-3.5 h-3.5 text-rose-500" />
                  <span>Biological Systems</span>
                </div>
                <p className="text-[10px] text-slate-500 dark:text-zinc-400 leading-normal">
                  Skeletal, Nervous, Circulatory &amp; Respiratory
                </p>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Bottom Legend / Inspector when a node is clicked */}
      {selectedNodeId && compiled && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-4 bg-white/95 dark:bg-[#18181b]/95 backdrop-blur-md px-5 py-2.5 rounded-2xl border border-cyan-500/40 shadow-2xl animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center gap-2">
            <div className="p-1 rounded-md bg-slate-100 dark:bg-zinc-800">
              {compiled.nodes.find((n) => n.id === selectedNodeId) &&
                getNodeIcon(compiled.nodes.find((n) => n.id === selectedNodeId)!)}
            </div>
            <span className="text-xs font-bold text-slate-900 dark:text-zinc-100">
              {compiled.nodes.find((n) => n.id === selectedNodeId)?.label}
            </span>
          </div>

          <div className="h-4 w-px bg-slate-200 dark:bg-zinc-800" />

          <div className="flex items-center gap-3 text-[11px] font-mono">
            <span className="text-emerald-600 dark:text-emerald-400">
              ← {activeNetwork?.upstreamNodes.size || 0} Callers
            </span>
            <span className="text-blue-600 dark:text-blue-400">
              → {activeNetwork?.downstreamNodes.size || 0} Targets
            </span>
          </div>

          <button
            onClick={() => setSelectedNodeId(null)}
            className="text-xs font-medium text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 ml-2"
          >
            Clear
          </button>
        </div>
      )}

      {/* Interactive Stencil Palette Dock */}
      <ArchitectureStencilPalette
        isOpen={isPaletteOpen}
        onToggle={() => setIsPaletteOpen((prev) => !prev)}
        onAddStencil={(stencil) => injectStencilIntoXml(stencil)}
      />
    </div>
  );
};
