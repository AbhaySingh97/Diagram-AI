import { Point2D } from '../spatial/AABB';

export interface ForceNode {
  id: string;
  width: number;
  height: number;
  x: number;
  y: number;
  isFixed?: boolean;
}

export interface ForceEdge {
  id: string;
  source: string;
  target: string;
  weight?: number;
}

export interface ForceLayoutResult {
  nodes: ForceNode[];
  width: number;
  height: number;
}

/**
 * Enterprise Fruchterman-Reingold Force-Directed Layout Engine
 * Simulates physical spring-attraction along communication edges and
 * Coulomb repulsion between nodes with temperature annealing to settle at optimal energy states.
 */
export class ForceDirectedLayout {
  public static layout(
    inputNodes: ForceNode[],
    edges: ForceEdge[],
    options: {
      iterations?: number;
      idealDistance?: number;
      initialTemperature?: number;
      coolingFactor?: number;
      canvasWidth?: number;
      canvasHeight?: number;
    } = {}
  ): ForceLayoutResult {
    const iterations = options.iterations ?? 80;
    const canvasWidth = options.canvasWidth ?? 1600;
    const canvasHeight = options.canvasHeight ?? 1000;
    const cooling = options.coolingFactor ?? 0.95;

    const n = inputNodes.length;
    if (n === 0) return { nodes: [], width: canvasWidth, height: canvasHeight };

    // Clone nodes and assign circular initial placement if not positioned
    const nodes: ForceNode[] = inputNodes.map((node, i) => {
      const angle = (2 * Math.PI * i) / n;
      const radius = Math.min(canvasWidth, canvasHeight) * 0.35;
      return {
        ...node,
        x: node.x !== undefined && node.x !== 0 ? node.x : canvasWidth / 2 + Math.cos(angle) * radius,
        y: node.y !== undefined && node.y !== 0 ? node.y : canvasHeight / 2 + Math.sin(angle) * radius
      };
    });

    const nodeMap = new Map<string, ForceNode>();
    nodes.forEach(node => nodeMap.set(node.id, node));

    // Optimal distance k based on area and node count
    const area = canvasWidth * canvasHeight;
    const k = options.idealDistance ?? Math.sqrt(area / Math.max(1, n)) * 0.85;
    let temp = options.initialTemperature ?? canvasWidth / 10;

    for (let iter = 0; iter < iterations; iter++) {
      const dispX = new Map<string, number>();
      const dispY = new Map<string, number>();
      nodes.forEach(node => {
        dispX.set(node.id, 0);
        dispY.set(node.id, 0);
      });

      // 1. Repulsive Forces between all pairs of nodes (Coulomb's Law: F_r = k^2 / d)
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const v = nodes[i];
          const u = nodes[j];

          const dx = v.x - u.x;
          const dy = v.y - u.y;
          const dist = Math.hypot(dx, dy) || 1e-4;

          // Min separation to protect node widths/heights from overlapping
          const minSafeDistance = (Math.max(v.width, v.height) + Math.max(u.width, u.height)) / 2 + 30;
          const effectiveDist = Math.max(dist, 10);

          const force = (k * k) / effectiveDist + (dist < minSafeDistance ? (minSafeDistance - dist) * 5 : 0);

          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;

          dispX.set(v.id, dispX.get(v.id)! + fx);
          dispY.set(v.id, dispY.get(v.id)! + fy);
          dispX.set(u.id, dispX.get(u.id)! - fx);
          dispY.set(u.id, dispY.get(u.id)! - fy);
        }
      }

      // 2. Attractive Forces along edges (Hooke's Law: F_a = d^2 / k)
      for (const e of edges) {
        const v = nodeMap.get(e.source);
        const u = nodeMap.get(e.target);
        if (!v || !u) continue;

        const dx = v.x - u.x;
        const dy = v.y - u.y;
        const dist = Math.hypot(dx, dy) || 1e-4;

        const weight = e.weight ?? 1.0;
        const force = ((dist * dist) / k) * weight;

        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;

        dispX.set(v.id, dispX.get(v.id)! - fx);
        dispY.set(v.id, dispY.get(v.id)! - fy);
        dispX.set(u.id, dispX.get(u.id)! + fx);
        dispY.set(u.id, dispY.get(u.id)! + fy);
      }

      // 3. Central Gravitational Pull (keeps disconnected components clustered)
      const centerX = canvasWidth / 2;
      const centerY = canvasHeight / 2;
      const gravity = 0.05;

      for (const node of nodes) {
        const dx = centerX - node.x;
        const dy = centerY - node.y;
        dispX.set(node.id, dispX.get(node.id)! + dx * gravity);
        dispY.set(node.id, dispY.get(node.id)! + dy * gravity);
      }

      // 4. Update Node Positions capped by temperature
      for (const node of nodes) {
        if (node.isFixed) continue;

        const dx = dispX.get(node.id)!;
        const dy = dispY.get(node.id)!;
        const disp = Math.hypot(dx, dy) || 1e-4;

        // Displacement is limited by current temperature
        const actualMove = Math.min(disp, temp);

        node.x += (dx / disp) * actualMove;
        node.y += (dy / disp) * actualMove;

        // Keep inside canvas boundary padding
        const pad = 60;
        node.x = Math.max(pad, Math.min(canvasWidth - node.width - pad, node.x));
        node.y = Math.max(pad, Math.min(canvasHeight - node.height - pad, node.y));
      }

      // Cool temperature
      temp *= cooling;
    }

    return {
      nodes,
      width: canvasWidth,
      height: canvasHeight
    };
  }
}
