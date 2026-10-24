import React, { useState, useMemo } from 'react';
import {
  Search,
  Server,
  Database,
  Cloud,
  Shield,
  Layers,
  Cpu,
  Globe,
  Radio,
  Lock,
  HardDrive,
  Workflow,
  ChevronLeft,
  ChevronRight,
  Plus
} from 'lucide-react';

export interface ArchitectureStencil {
  id: string;
  name: string;
  category: 'AWS' | 'Azure/GCP' | 'Databases' | 'Network' | 'Compute';
  icon: string;
  tier: string;
  type: string;
  style: string;
  defaultWidth: number;
  defaultHeight: number;
  description: string;
}

export const ARCHITECTURE_STENCILS: ArchitectureStencil[] = [
  // AWS Cloud
  {
    id: 'aws-alb',
    name: 'AWS ALB',
    category: 'AWS',
    icon: 'Globe',
    tier: 'Ingress & Network',
    type: 'gateway',
    style: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#fef3c7;strokeColor=#f59e0b;strokeWidth=2;fontStyle=1;',
    defaultWidth: 140,
    defaultHeight: 60,
    description: 'Application Load Balancer with Layer 7 SSL termination'
  },
  {
    id: 'aws-ecs',
    name: 'AWS ECS Fargate',
    category: 'AWS',
    icon: 'Cpu',
    tier: 'Compute',
    type: 'microservice',
    style: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#ffedd5;strokeColor=#ea580c;strokeWidth=2;fontStyle=1;',
    defaultWidth: 140,
    defaultHeight: 60,
    description: 'Serverless container task runner'
  },
  {
    id: 'aws-eks',
    name: 'AWS EKS Cluster',
    category: 'AWS',
    icon: 'Layers',
    tier: 'Compute',
    type: 'cloud',
    style: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#ffedd5;strokeColor=#c2410c;strokeWidth=2;dashed=1;fontStyle=1;',
    defaultWidth: 160,
    defaultHeight: 70,
    description: 'Managed Kubernetes Cluster node pool'
  },
  {
    id: 'aws-lambda',
    name: 'AWS Lambda',
    category: 'AWS',
    icon: 'Cpu',
    tier: 'Serverless',
    type: 'microservice',
    style: 'shape=hexagon;perimeter=hexagonPerimeter2;whiteSpace=wrap;html=1;fixedSize=1;fillColor=#fed7aa;strokeColor=#f97316;strokeWidth=2;fontStyle=1;',
    defaultWidth: 130,
    defaultHeight: 65,
    description: 'Event-driven serverless compute runtime'
  },
  {
    id: 'aws-s3',
    name: 'AWS S3 Bucket',
    category: 'AWS',
    icon: 'HardDrive',
    tier: 'Storage',
    type: 'storage',
    style: 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=15;fillColor=#bbf7d0;strokeColor=#16a34a;strokeWidth=2;fontStyle=1;',
    defaultWidth: 120,
    defaultHeight: 70,
    description: 'Durable multi-region object storage'
  },
  {
    id: 'aws-aurora',
    name: 'RDS Aurora (HA)',
    category: 'AWS',
    icon: 'Database',
    tier: 'Data Persistence',
    type: 'database',
    style: 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=15;fillColor=#dbeafe;strokeColor=#2563eb;strokeWidth=2;fontStyle=1;',
    defaultWidth: 130,
    defaultHeight: 70,
    description: 'Clustered multi-AZ relational database'
  },
  {
    id: 'aws-dynamodb',
    name: 'DynamoDB',
    category: 'AWS',
    icon: 'Database',
    tier: 'Data Persistence',
    type: 'database',
    style: 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=15;fillColor=#fef08a;strokeColor=#ca8a04;strokeWidth=2;fontStyle=1;',
    defaultWidth: 130,
    defaultHeight: 70,
    description: 'Ultra-low-latency distributed NoSQL key-value store'
  },
  {
    id: 'aws-sqs',
    name: 'SQS FIFO Queue',
    category: 'AWS',
    icon: 'Workflow',
    tier: 'Messaging',
    type: 'queue',
    style: 'shape=process;whiteSpace=wrap;html=1;backgroundOutline=1;fillColor=#f3e8ff;strokeColor=#9333ea;strokeWidth=2;fontStyle=1;',
    defaultWidth: 140,
    defaultHeight: 55,
    description: 'Decoupled asynchronous FIFO message queue'
  },
  {
    id: 'aws-sns',
    name: 'SNS Pub/Sub Topic',
    category: 'AWS',
    icon: 'Radio',
    tier: 'Messaging',
    type: 'queue',
    style: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#f3e8ff;strokeColor=#7e22ce;strokeWidth=2;fontStyle=1;',
    defaultWidth: 140,
    defaultHeight: 55,
    description: 'Fan-out event notification topic'
  },
  {
    id: 'aws-cloudfront',
    name: 'CloudFront CDN',
    category: 'AWS',
    icon: 'Globe',
    tier: 'Edge Network',
    type: 'gateway',
    style: 'shape=ellipse;whiteSpace=wrap;html=1;fillColor=#e0f2fe;strokeColor=#0284c7;strokeWidth=2;fontStyle=1;',
    defaultWidth: 120,
    defaultHeight: 65,
    description: 'Global low-latency content delivery network'
  },

  // Azure & GCP
  {
    id: 'gcp-gke',
    name: 'Google GKE',
    category: 'Azure/GCP',
    icon: 'Layers',
    tier: 'Compute',
    type: 'cloud',
    style: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#dbeafe;strokeColor=#3b82f6;strokeWidth=2;dashed=1;fontStyle=1;',
    defaultWidth: 150,
    defaultHeight: 65,
    description: 'Google Kubernetes Engine Autopilot cluster'
  },
  {
    id: 'gcp-cloudrun',
    name: 'Cloud Run',
    category: 'Azure/GCP',
    icon: 'Cpu',
    tier: 'Compute',
    type: 'microservice',
    style: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#dbeafe;strokeColor=#2563eb;strokeWidth=2;fontStyle=1;',
    defaultWidth: 130,
    defaultHeight: 60,
    description: 'Fully managed serverless container runtime'
  },
  {
    id: 'gcp-bigquery',
    name: 'BigQuery OLAP',
    category: 'Azure/GCP',
    icon: 'Database',
    tier: 'Analytics',
    type: 'database',
    style: 'shape=cylinder3;whiteSpace=wrap;html=1;fillColor=#e0e7ff;strokeColor=#4f46e5;strokeWidth=2;fontStyle=1;',
    defaultWidth: 130,
    defaultHeight: 70,
    description: 'Petabyte-scale serverless SQL data warehouse'
  },
  {
    id: 'azure-aks',
    name: 'Azure AKS',
    category: 'Azure/GCP',
    icon: 'Layers',
    tier: 'Compute',
    type: 'cloud',
    style: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#e0f2fe;strokeColor=#0284c7;strokeWidth=2;dashed=1;fontStyle=1;',
    defaultWidth: 150,
    defaultHeight: 65,
    description: 'Managed Azure Kubernetes Service'
  },
  {
    id: 'azure-blob',
    name: 'Azure Blob Storage',
    category: 'Azure/GCP',
    icon: 'HardDrive',
    tier: 'Storage',
    type: 'storage',
    style: 'shape=cylinder3;whiteSpace=wrap;html=1;fillColor=#bbf7d0;strokeColor=#16a34a;strokeWidth=2;fontStyle=1;',
    defaultWidth: 130,
    defaultHeight: 70,
    description: 'Massively scalable object storage for cloud payloads'
  },

  // Databases & Caches
  {
    id: 'db-postgres',
    name: 'PostgreSQL DB',
    category: 'Databases',
    icon: 'Database',
    tier: 'Persistence',
    type: 'database',
    style: 'shape=cylinder3;whiteSpace=wrap;html=1;fillColor=#dbeafe;strokeColor=#1d4ed8;strokeWidth=2;fontStyle=1;',
    defaultWidth: 130,
    defaultHeight: 70,
    description: 'ACID transactional SQL relational engine'
  },
  {
    id: 'db-mongo',
    name: 'MongoDB Atlas',
    category: 'Databases',
    icon: 'Database',
    tier: 'Persistence',
    type: 'database',
    style: 'shape=cylinder3;whiteSpace=wrap;html=1;fillColor=#dcfce7;strokeColor=#15803d;strokeWidth=2;fontStyle=1;',
    defaultWidth: 130,
    defaultHeight: 70,
    description: 'JSON document store with auto-sharding'
  },
  {
    id: 'db-redis',
    name: 'Redis Cluster',
    category: 'Databases',
    icon: 'Database',
    tier: 'Caching',
    type: 'cache',
    style: 'shape=cylinder3;whiteSpace=wrap;html=1;fillColor=#fee2e2;strokeColor=#ef4444;strokeWidth=2;fontStyle=1;',
    defaultWidth: 120,
    defaultHeight: 65,
    description: 'Sub-millisecond in-memory cache & pub/sub broker'
  },
  {
    id: 'event-kafka',
    name: 'Apache Kafka',
    category: 'Databases',
    icon: 'Workflow',
    tier: 'Streaming',
    type: 'queue',
    style: 'shape=process;whiteSpace=wrap;html=1;fillColor=#ffedd5;strokeColor=#ea580c;strokeWidth=2;fontStyle=1;',
    defaultWidth: 140,
    defaultHeight: 60,
    description: 'High-throughput partitioned event stream log'
  },
  {
    id: 'db-elastic',
    name: 'Elasticsearch',
    category: 'Databases',
    icon: 'Search',
    tier: 'Search & Observability',
    type: 'database',
    style: 'shape=cylinder3;whiteSpace=wrap;html=1;fillColor=#fef3c7;strokeColor=#d97706;strokeWidth=2;fontStyle=1;',
    defaultWidth: 130,
    defaultHeight: 70,
    description: 'Full-text distributed search and analytics index'
  },
  {
    id: 'db-neo4j',
    name: 'Neo4j Graph DB',
    category: 'Databases',
    icon: 'Database',
    tier: 'Graph Store',
    type: 'database',
    style: 'shape=cylinder3;whiteSpace=wrap;html=1;fillColor=#ede9fe;strokeColor=#6d28d9;strokeWidth=2;fontStyle=1;',
    defaultWidth: 130,
    defaultHeight: 70,
    description: 'Native graph engine with Cypher relationships'
  },

  // Network & Security
  {
    id: 'sec-cloudflare',
    name: 'Cloudflare WAF',
    category: 'Network',
    icon: 'Shield',
    tier: 'Edge Security',
    type: 'gateway',
    style: 'shape=rect;rounded=1;whiteSpace=wrap;html=1;fillColor=#ffedd5;strokeColor=#f97316;strokeWidth=2;fontStyle=1;',
    defaultWidth: 140,
    defaultHeight: 60,
    description: 'DDoS mitigation and web application firewall'
  },
  {
    id: 'sec-apigw',
    name: 'API Gateway',
    category: 'Network',
    icon: 'Server',
    tier: 'Gateway',
    type: 'gateway',
    style: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#fef3c7;strokeColor=#f59e0b;strokeWidth=2;fontStyle=1;',
    defaultWidth: 130,
    defaultHeight: 60,
    description: 'API routing, JWT auth verification, and rate limiting'
  },
  {
    id: 'sec-vpc',
    name: 'Virtual Private Cloud',
    category: 'Network',
    icon: 'Cloud',
    tier: 'Network Boundary',
    type: 'cloud',
    style: 'swimlane;whiteSpace=wrap;html=1;fillColor=#f8fafc;strokeColor=#0284c7;strokeWidth=1.5;dashed=1;fontStyle=1;',
    defaultWidth: 320,
    defaultHeight: 220,
    description: 'Isolated network envelope with private/public subnets'
  },
  {
    id: 'sec-vault',
    name: 'HashiCorp Vault',
    category: 'Network',
    icon: 'Lock',
    tier: 'Security & Secrets',
    type: 'microservice',
    style: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#f3e8ff;strokeColor=#7e22ce;strokeWidth=2;fontStyle=1;',
    defaultWidth: 130,
    defaultHeight: 60,
    description: 'Dynamic secret management and encryption-as-a-service'
  },

  // Compute & Clients
  {
    id: 'client-browser',
    name: 'Web Client (SPA)',
    category: 'Compute',
    icon: 'Globe',
    tier: 'Client Presentation',
    type: 'actor',
    style: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#e0f2fe;strokeColor=#0284c7;strokeWidth=2;fontStyle=1;',
    defaultWidth: 130,
    defaultHeight: 60,
    description: 'React / Next.js single page frontend application'
  },
  {
    id: 'client-mobile',
    name: 'Mobile App',
    category: 'Compute',
    icon: 'Globe',
    tier: 'Client Presentation',
    type: 'actor',
    style: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#e0f2fe;strokeColor=#0284c7;strokeWidth=2;fontStyle=1;',
    defaultWidth: 120,
    defaultHeight: 60,
    description: 'iOS & Android mobile native or React Native client'
  },
  {
    id: 'srv-microservice',
    name: 'Core Microservice',
    category: 'Compute',
    icon: 'Server',
    tier: 'Application Logic',
    type: 'microservice',
    style: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#f3e8ff;strokeColor=#9333ea;strokeWidth=2;fontStyle=1;',
    defaultWidth: 140,
    defaultHeight: 60,
    description: 'REST / gRPC enterprise business logic domain service'
  },
  {
    id: 'srv-worker',
    name: 'Async Background Worker',
    category: 'Compute',
    icon: 'Cpu',
    tier: 'Background Processing',
    type: 'microservice',
    style: 'rounded=1;whiteSpace=wrap;html=1;fillColor=#fef9c3;strokeColor=#ca8a04;strokeWidth=2;fontStyle=1;',
    defaultWidth: 150,
    defaultHeight: 60,
    description: 'Continuous consumer worker processing event queues'
  }
];

interface ArchitectureStencilPaletteProps {
  isOpen: boolean;
  onToggle: () => void;
  onAddStencil: (stencil: ArchitectureStencil, dropX?: number, dropY?: number) => void;
}

export const ArchitectureStencilPalette: React.FC<ArchitectureStencilPaletteProps> = ({
  isOpen,
  onToggle,
  onAddStencil
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = ['All', 'AWS', 'Azure/GCP', 'Databases', 'Network', 'Compute'];

  const filteredStencils = useMemo(() => {
    return ARCHITECTURE_STENCILS.filter((s) => {
      const matchesCategory = selectedCategory === 'All' || s.category === selectedCategory;
      const matchesSearch =
        !searchQuery ||
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.tier.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  const renderIcon = (iconName: string) => {
    switch (iconName) {
      case 'Database': return <Database className="w-3.5 h-3.5 text-blue-500" />;
      case 'HardDrive': return <HardDrive className="w-3.5 h-3.5 text-emerald-500" />;
      case 'Cpu': return <Cpu className="w-3.5 h-3.5 text-orange-500" />;
      case 'Layers': return <Layers className="w-3.5 h-3.5 text-indigo-500" />;
      case 'Shield': return <Shield className="w-3.5 h-3.5 text-rose-500" />;
      case 'Lock': return <Lock className="w-3.5 h-3.5 text-purple-500" />;
      case 'Workflow': return <Workflow className="w-3.5 h-3.5 text-purple-500" />;
      case 'Radio': return <Radio className="w-3.5 h-3.5 text-violet-500" />;
      case 'Cloud': return <Cloud className="w-3.5 h-3.5 text-sky-500" />;
      case 'Globe': return <Globe className="w-3.5 h-3.5 text-cyan-500" />;
      default: return <Server className="w-3.5 h-3.5 text-slate-500" />;
    }
  };

  return (
    <div
      className={`absolute top-12 left-0 bottom-0 z-30 transition-all duration-300 flex ${
        isOpen ? 'w-72' : 'w-0'
      }`}
    >
      {/* Drawer Body */}
      <div
        className={`w-72 h-full bg-white/95 dark:bg-[#121214]/95 backdrop-blur-md border-r border-slate-200 dark:border-[#27272a] shadow-xl flex flex-col transition-transform duration-300 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="p-3 border-b border-slate-200 dark:border-[#27272a] flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Layers className="w-4 h-4 text-emerald-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-[#f5f5f7]">
              Component Stencils
            </h3>
          </div>
          <button
            onClick={onToggle}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#27272a]"
            title="Collapse palette"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        {/* Search */}
        <div className="p-2 border-b border-slate-100 dark:border-[#27272a]/60">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter stencils (e.g. S3, Kafka, Redis)..."
              className="w-full pl-8 pr-2 py-1.5 text-xs bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-[#27272a] rounded-md text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="px-2 py-1.5 border-b border-slate-100 dark:border-[#27272a]/60 flex gap-1 overflow-x-auto no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-2 py-0.5 rounded text-[10px] font-medium whitespace-nowrap transition-colors ${
                selectedCategory === cat
                  ? 'bg-emerald-600 text-white font-semibold'
                  : 'bg-slate-100 dark:bg-[#27272a] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#323238]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Stencil List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
          <div className="text-[10px] text-slate-400 dark:text-slate-500 px-1 mb-1 font-mono">
            DRAG ONTO CANVAS OR CLICK (+)
          </div>
          {filteredStencils.map((stencil) => (
            <div
              key={stencil.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/json', JSON.stringify(stencil));
                e.dataTransfer.effectAllowed = 'copy';
              }}
              className="group p-2 rounded-lg border border-slate-200 dark:border-[#27272a] bg-slate-50/50 dark:bg-[#18181b]/50 hover:bg-white dark:hover:bg-[#222226] hover:border-emerald-500/50 dark:hover:border-emerald-500/50 transition cursor-grab active:cursor-grabbing shadow-2xs hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="p-1 rounded bg-white dark:bg-[#121214] border border-slate-200 dark:border-[#27272a]">
                    {renderIcon(stencil.icon)}
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {stencil.name}
                    </h4>
                    <span className="text-[9px] font-mono text-slate-400 dark:text-slate-500">
                      {stencil.tier}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => onAddStencil(stencil)}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition"
                  title="Add to canvas"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1">
                {stencil.description}
              </p>
            </div>
          ))}

          {filteredStencils.length === 0 && (
            <div className="text-center py-8 text-xs text-slate-400">
              No matching stencils found for "{searchQuery}".
            </div>
          )}
        </div>
      </div>

      {/* Floating Toggle Tab when collapsed */}
      {!isOpen && (
        <button
          onClick={onToggle}
          className="absolute top-3 left-0 z-40 flex items-center space-x-1.5 px-2.5 py-1.5 bg-white dark:bg-[#18181b] border border-l-0 border-slate-200 dark:border-[#27272a] rounded-r-md shadow-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-emerald-600 dark:hover:text-emerald-400 transition"
          title="Open Architecture Stencil Palette"
        >
          <Layers className="w-3.5 h-3.5 text-emerald-500" />
          <span className="text-[11px] font-bold">Stencils</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
