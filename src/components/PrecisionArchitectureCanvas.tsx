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

interface PrecisionArchitectureCanvasProps {
  xml: string;
  diagramTitle?: string;
  isDark?: boolean;
  onXmlUpdated?: (newXml: string) => void;
  onSwitchToDrawio?: () => void;
}

export const PrecisionArchitectureCanvas: React.FC<PrecisionArchitectureCanvasProps> = ({
  xml,
  diagramTitle = 'System Architecture',
  isDark = false,
  onXmlUpdated: _onXmlUpdated,
  onSwitchToDrawio
}) => {
  const [compiled, setCompiled] = useState<CompiledArchitecture | null>(null);
  const [isCompiling, setIsCompiling] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 40, y: 40 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [animateTraffic, setAnimateTraffic] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);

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
    const padding = 80;

    const scaleX = (clientWidth - padding * 2) / compiled.width;
    const scaleY = (clientHeight - padding * 2) / compiled.height;
    const fitZoom = Math.max(0.2, Math.min(1.2, Math.min(scaleX, scaleY)));

    setZoom(fitZoom);
    setPan({
      x: Math.max(20, (clientWidth - compiled.width * fitZoom) / 2),
      y: Math.max(20, (clientHeight - compiled.height * fitZoom) / 2)
    });
  }, [compiled]);

  // Auto-fit on initial load
  useEffect(() => {
    if (compiled) {
      handleFitToScreen();
    }
  }, [compiled, handleFitToScreen]);

  // Mouse wheel zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
    setZoom((prev) => Math.max(0.15, Math.min(4.0, prev * zoomFactor)));
  };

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
  };

  const handleMouseUp = () => {
    setIsDragging(false);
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

  const getNodeIcon = (cat: CompiledNode['category']) => {
    switch (cat) {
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
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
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
          {/* Animated Traffic Toggle */}
          <button
            onClick={() => setAnimateTraffic((prev) => !prev)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
              animateTraffic
                ? 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30'
                : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
            }`}
            title="Toggle Live Data-Flow Traffic Animation"
          >
            <Activity className={`w-3.5 h-3.5 ${animateTraffic ? 'animate-pulse text-cyan-500' : ''}`} />
            <span className="hidden md:inline text-[11px]">Live Traffic</span>
          </button>

          <div className="h-4 w-px bg-slate-200 dark:bg-zinc-800 mx-0.5" />

          {/* Zoom controls */}
          <button
            onClick={() => setZoom((z) => Math.min(4.0, z * 1.2))}
            className="p-1.5 rounded-lg text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <span className="text-[10px] font-mono font-semibold px-1 text-slate-500 dark:text-zinc-400 min-w-[36px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom((z) => Math.max(0.15, z / 1.2))}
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
              const isActive = activeNetwork ? activeNetwork.activeRouteIds.has(route.id) : false;
              const isDimmed = activeNetwork ? !isActive : false;

              const strokeColor = isActive
                ? '#06b6d4'
                : isDark
                ? '#52525b'
                : '#64748b';

              const strokeWidth = isActive ? 2.5 : 1.75;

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
                    strokeDasharray={route.style === 'dashed' ? '5,4' : 'none'}
                    markerEnd={isActive ? 'url(#precision-arrow-active)' : 'url(#precision-arrow)'}
                    className="transition-all"
                  />

                  {/* Animated Traffic Packet Dot */}
                  {animateTraffic && !isDimmed && (
                    <circle r="3.5" fill={isActive ? '#06b6d4' : '#38bdf8'}>
                      <animateMotion
                        path={route.pathData}
                        dur={route.trafficType === 'stream' ? '1.8s' : '3.2s'}
                        repeatCount="indefinite"
                      />
                    </circle>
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
                        stroke={isActive ? '#06b6d4' : isDark ? '#3f3f46' : '#cbd5e1'}
                        strokeWidth="1"
                        className="shadow-sm"
                      />
                      <text
                        x="0"
                        y="3"
                        textAnchor="middle"
                        fill={isActive ? '#06b6d4' : isDark ? '#d4d4d8' : '#475569'}
                        fontSize="9.5"
                        fontWeight="600"
                        fontFamily="sans-serif"
                      >
                        {route.label.length > 14 ? `${route.label.slice(0, 13)}…` : route.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Render Node Cards */}
            {compiled.nodes.map((node) => {
              const styles = getCategoryStyles(node.category);
              const isSelected = selectedNodeId === node.id;
              const isConnected = activeNetwork
                ? activeNetwork.upstreamNodes.has(node.id) || activeNetwork.downstreamNodes.has(node.id)
                : false;
              const isDimmed = activeNetwork ? !isSelected && !isConnected : false;

              const isMatch = searchQuery.trim()
                ? (node.label + ' ' + (node.sublabel || '')).toLowerCase().includes(searchQuery.toLowerCase())
                : true;

              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedNodeId((prev) => (prev === node.id ? null : node.id));
                  }}
                  className="cursor-pointer transition-all duration-150"
                  opacity={isDimmed || !isMatch ? 0.25 : 1}
                  filter={isSelected ? 'url(#glow-active)' : undefined}
                >
                  {/* Card Background Rect */}
                  <rect
                    width={node.width}
                    height={node.height}
                    rx="10"
                    ry="10"
                    fill={isDark ? '#18181b' : styles.fill}
                    stroke={isSelected ? '#06b6d4' : isDark ? '#27272a' : styles.stroke}
                    strokeWidth={isSelected ? 2.5 : 1.5}
                    className="shadow-sm hover:shadow-md transition-all"
                  />

                  {/* Header Category Ribbon */}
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
                  {/* Flat bottom for ribbon */}
                  <rect
                    x="0"
                    y="12"
                    width={node.width}
                    height="10"
                    fill={isDark ? '#27272a' : styles.iconBg}
                    className="opacity-75"
                  />

                  {/* Category Pill Tag */}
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

                  {/* Live Status Indicator Pulse */}
                  <circle cx={node.width - 14} cy="11" r="3.5" fill="#10b981" />

                  {/* Node Title */}
                  <text
                    x="12"
                    y="45"
                    fill={isDark ? '#f4f4f5' : '#0f172a'}
                    fontSize="12.5"
                    fontWeight="bold"
                    fontFamily="sans-serif"
                  >
                    {node.label.length > 22 ? `${node.label.slice(0, 20)}…` : node.label}
                  </text>

                  {/* Node Subtitle / Meta */}
                  <text
                    x="12"
                    y="64"
                    fill={isDark ? '#71717a' : '#64748b'}
                    fontSize="10"
                    fontFamily="sans-serif"
                  >
                    {node.sublabel || `${node.category} service tier`}
                  </text>

                  {/* Port Connection Dots (North, South, East, West) */}
                  <circle cx={node.width / 2} cy="0" r="3" fill={styles.stroke} opacity="0.6" />
                  <circle cx={node.width / 2} cy={node.height} r="3" fill={styles.stroke} opacity="0.6" />
                  <circle cx="0" cy={node.height / 2} r="3" fill={styles.stroke} opacity="0.6" />
                  <circle cx={node.width} cy={node.height / 2} r="3" fill={styles.stroke} opacity="0.6" />
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* Floating Bottom Legend / Inspector when a node is clicked */}
      {selectedNodeId && compiled && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-4 bg-white/95 dark:bg-[#18181b]/95 backdrop-blur-md px-5 py-2.5 rounded-2xl border border-cyan-500/40 shadow-2xl animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center gap-2">
            <div className="p-1 rounded-md bg-slate-100 dark:bg-zinc-800">
              {compiled.nodes.find((n) => n.id === selectedNodeId) &&
                getNodeIcon(compiled.nodes.find((n) => n.id === selectedNodeId)!.category)}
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
    </div>
  );
};
