import { ArchitectureGraphAST, ArchitectureGraphNode, ArchitectureGraphEdge } from '../../services/architectureCompilerService';

export interface DockerComposeOutput {
  yaml: string;
  servicesCount: number;
  networksCount: number;
  volumesCount: number;
}

/**
 * Enterprise Docker Compose Generator
 * Produces production Compose specs adhering to Compose v3.8+ standards:
 * - Microservice network segmentation (public / internal / persistence)
 * - Strict container health checks with retry loops
 * - Dynamic environment injection linking dependent services
 * - Named persistent volume provisioning for stateful data
 */
export class DockerComposeGenerator {
  public static generate(ast: ArchitectureGraphAST): DockerComposeOutput {
    const services: Record<string, any> = {};
    const volumes: Record<string, any> = {};
    const networks: Record<string, any> = {
      'public-net': { driver: 'bridge' },
      'app-net': { driver: 'bridge' },
      'data-net': { internal: true }
    };

    const upstreamMap = new Map<string, ArchitectureGraphEdge[]>();
    const downstreamMap = new Map<string, ArchitectureGraphEdge[]>();
    const nodeLookup = new Map<string, ArchitectureGraphNode>();

    ast.nodes.forEach(n => nodeLookup.set(n.id, n));
    ast.edges.forEach(e => {
      if (!downstreamMap.has(e.source)) downstreamMap.set(e.source, []);
      downstreamMap.get(e.source)!.push(e);

      if (!upstreamMap.has(e.target)) upstreamMap.set(e.target, []);
      upstreamMap.get(e.target)!.push(e);
    });

    for (const node of ast.nodes) {
      if (node.category === 'client') continue;

      const serviceName = this.toServiceName(node.label || node.id);
      const isGateway = node.category === 'gateway';
      const isStateful = node.category === 'database' || node.category === 'cache' || node.category === 'queue' || node.category === 'storage';
      const port = this.resolvePort(node);
      const image = this.resolveContainerImage(node);

      // Determine networks
      const serviceNetworks: string[] = [];
      if (isGateway) {
        serviceNetworks.push('public-net', 'app-net');
      } else if (isStateful) {
        serviceNetworks.push('data-net', 'app-net');
      } else {
        serviceNetworks.push('app-net');
      }

      // Dependencies
      const dependsOn: Record<string, { condition: string }> = {};
      const downstreamEdges = downstreamMap.get(node.id) || [];
      const env: Record<string, string> = {
        NODE_ENV: 'production',
        PORT: port.toString()
      };

      downstreamEdges.forEach(edge => {
        const targetNode = nodeLookup.get(edge.target);
        if (targetNode && targetNode.category !== 'client') {
          const targetName = this.toServiceName(targetNode.label || targetNode.id);
          const targetPort = this.resolvePort(targetNode);
          dependsOn[targetName] = { condition: 'service_healthy' };

          if (targetNode.category === 'database') {
            env['DATABASE_URL'] = `postgres://postgres:postgres@${targetName}:${targetPort}/production_db`;
          } else if (targetNode.category === 'cache') {
            env['REDIS_URL'] = `redis://${targetName}:${targetPort}`;
          } else if (targetNode.category === 'queue') {
            env['KAFKA_BROKERS'] = `${targetName}:${targetPort}`;
          } else {
            env[`${targetName.toUpperCase().replace(/-/g, '_')}_SERVICE_URL`] = `http://${targetName}:${targetPort}`;
          }
        }
      });

      const serviceDef: Record<string, any> = {
        image,
        container_name: serviceName,
        restart: 'unless-stopped',
        networks: serviceNetworks
      };

      // Expose ports for gateways and debug
      if (isGateway) {
        serviceDef.ports = [`${port}:${port}`];
      }

      if (Object.keys(dependsOn).length > 0) {
        serviceDef.depends_on = dependsOn;
      }

      if (Object.keys(env).length > 0) {
        serviceDef.environment = env;
      }

      // Add Volumes & Healthchecks
      if (node.category === 'database') {
        const volName = `${serviceName}_data`;
        volumes[volName] = {};
        serviceDef.volumes = [`${volName}:/var/lib/postgresql/data`];
        serviceDef.environment.POSTGRES_USER = 'postgres';
        serviceDef.environment.POSTGRES_PASSWORD = 'supersecretpassword';
        serviceDef.environment.POSTGRES_DB = 'production_db';
        serviceDef.healthcheck = {
          test: ['CMD-SHELL', 'pg_isready -U postgres -d production_db'],
          interval: '10s',
          timeout: '5s',
          retries: 5,
          start_period: '10s'
        };
      } else if (node.category === 'cache') {
        const volName = `${serviceName}_data`;
        volumes[volName] = {};
        serviceDef.volumes = [`${volName}:/data`];
        serviceDef.healthcheck = {
          test: ['CMD', 'redis-cli', 'ping'],
          interval: '10s',
          timeout: '5s',
          retries: 3
        };
      } else {
        serviceDef.healthcheck = {
          test: ['CMD', 'curl', '-f', `http://localhost:${port}/healthz`],
          interval: '15s',
          timeout: '5s',
          retries: 3,
          start_period: '5s'
        };
      }

      services[serviceName] = serviceDef;
    }

    const yaml = this.serializeYaml({
      version: '3.8',
      services,
      networks,
      volumes: Object.keys(volumes).length > 0 ? volumes : undefined
    });

    return {
      yaml,
      servicesCount: Object.keys(services).length,
      networksCount: Object.keys(networks).length,
      volumesCount: Object.keys(volumes).length
    };
  }

  private static toServiceName(str: string): string {
    return str.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'service';
  }

  private static resolvePort(node: ArchitectureGraphNode): number {
    const label = (node.label || '').toLowerCase();
    if (label.includes('postgres') || label.includes('sql') || node.category === 'database') return 5432;
    if (label.includes('redis') || node.category === 'cache') return 6379;
    if (label.includes('mongo')) return 27017;
    if (label.includes('kafka') || node.category === 'queue') return 9092;
    if (node.category === 'gateway') return 80;
    return 8080;
  }

  private static resolveContainerImage(node: ArchitectureGraphNode): string {
    if (node.technology) return node.technology;
    const label = (node.label || '').toLowerCase();
    if (label.includes('postgres')) return 'postgres:15-alpine';
    if (label.includes('redis')) return 'redis:7-alpine';
    if (label.includes('mongo')) return 'mongo:6.0';
    if (label.includes('kafka')) return 'confluentinc/cp-kafka:7.5.0';
    if (node.category === 'gateway') return 'traefik:v2.10';
    return 'node:20-alpine';
  }

  private static serializeYaml(obj: any, indent = 0): string {
    const spaces = ' '.repeat(indent);
    let output = '';

    for (const [key, val] of Object.entries(obj)) {
      if (val === undefined) continue;

      if (Array.isArray(val)) {
        output += `${spaces}${key}:\n`;
        val.forEach(item => {
          if (typeof item === 'object') {
            output += `${spaces}  -\n${this.serializeYaml(item, indent + 4)}`;
          } else {
            output += `${spaces}  - ${item}\n`;
          }
        });
      } else if (typeof val === 'object' && val !== null) {
        output += `${spaces}${key}:\n${this.serializeYaml(val, indent + 2)}`;
      } else {
        const formattedVal = typeof val === 'string' && (key === 'version' || val.includes(':') || val.includes(' ') || val.includes('$') || /^[0-9.]+$/.test(val)) 
          ? `"${val}"` 
          : val;
        output += `${spaces}${key}: ${formattedVal}\n`;
      }
    }

    return output;
  }
}
