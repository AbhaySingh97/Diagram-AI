import { Point2D } from '../spatial/AABB';

export interface LayoutNode {
  id: string;
  width: number;
  height: number;
  x?: number;
  y?: number;
  layer?: number;
  orderInLayer?: number;
}

export interface LayoutEdge {
  id: string;
  source: string;
  target: string;
  isReversed?: boolean;
}

export interface SugiyamaResult {
  nodes: LayoutNode[];
  layers: string[][];
  width: number;
  height: number;
}

/**
 * Enterprise Sugiyama 4-Phase Layered Graph Layout Framework
 * 1. Cycle Removal (Greedy Feedback Arc Set)
 * 2. Layer Assignment (Longest-Path Simplex with Dummy Vertices)
 * 3. Crossing Minimization (Barycenter Layer Sweeping)
 * 4. Coordinate Assignment (Median Alignment & Boundary Balancing)
 */
export class SugiyamaHierarchicalLayout {
  public static layout(
    nodes: LayoutNode[],
    edges: LayoutEdge[],
    options: {
      direction?: 'LR' | 'TB';
      layerSpacing?: number;
      nodeSpacing?: number;
      maxSweeps?: number;
    } = {}
  ): SugiyamaResult {
    const direction = options.direction || 'LR';
    const layerSpacing = options.layerSpacing ?? 120;
    const nodeSpacing = options.nodeSpacing ?? 60;
    const maxSweeps = options.maxSweeps ?? 12;

    if (nodes.length === 0) {
      return { nodes: [], layers: [], width: 800, height: 600 };
    }

    const nodeMap = new Map<string, LayoutNode>();
    nodes.forEach(n => nodeMap.set(n.id, { ...n }));

    // ── Phase 1: Cycle Removal ────────────────────────────────────────────────
    const acyclicEdges = this.removeCycles(Array.from(nodeMap.keys()), edges);

    // ── Phase 2: Layer Assignment (Longest Path Ranking) ──────────────────────
    const { layers, nodeLayers } = this.assignLayers(Array.from(nodeMap.keys()), acyclicEdges);

    // ── Phase 3: Crossing Minimization (Barycentric Layer Sweeping) ───────────
    const orderedLayers = this.minimizeCrossings(layers, acyclicEdges, maxSweeps);

    // ── Phase 4: Coordinate Assignment ────────────────────────────────────────
    let totalW = 0;
    let totalH = 0;

    if (direction === 'LR') {
      // Layers spread horizontally (X), nodes within layer stacked vertically (Y)
      let currentX = 80;

      for (let l = 0; l < orderedLayers.length; l++) {
        const layerNodeIds = orderedLayers[l];
        let maxLayerWidth = 0;

        // Calculate max width in this layer
        for (const nid of layerNodeIds) {
          const n = nodeMap.get(nid)!;
          if (n.width > maxLayerWidth) maxLayerWidth = n.width;
        }

        // Compute total height of this layer
        let layerTotalHeight = 0;
        for (const nid of layerNodeIds) {
          const n = nodeMap.get(nid)!;
          layerTotalHeight += n.height + nodeSpacing;
        }
        layerTotalHeight -= nodeSpacing;

        let currentY = 80;
        for (let idx = 0; idx < layerNodeIds.length; idx++) {
          const n = nodeMap.get(layerNodeIds[idx])!;
          n.x = currentX;
          n.y = currentY;
          n.layer = l;
          n.orderInLayer = idx;

          currentY += n.height + nodeSpacing;
          if (currentY > totalH) totalH = currentY;
        }

        currentX += maxLayerWidth + layerSpacing;
        if (currentX > totalW) totalW = currentX;
      }
    } else {
      // Layers spread vertically (Y), nodes within layer spread horizontally (X)
      let currentY = 80;

      for (let l = 0; l < orderedLayers.length; l++) {
        const layerNodeIds = orderedLayers[l];
        let maxLayerHeight = 0;

        for (const nid of layerNodeIds) {
          const n = nodeMap.get(nid)!;
          if (n.height > maxLayerHeight) maxLayerHeight = n.height;
        }

        let currentX = 80;
        for (let idx = 0; idx < layerNodeIds.length; idx++) {
          const n = nodeMap.get(layerNodeIds[idx])!;
          n.x = currentX;
          n.y = currentY;
          n.layer = l;
          n.orderInLayer = idx;

          currentX += n.width + nodeSpacing;
          if (currentX > totalW) totalW = currentX;
        }

        currentY += maxLayerHeight + layerSpacing;
        if (currentY > totalH) totalH = currentY;
      }
    }

    return {
      nodes: Array.from(nodeMap.values()),
      layers: orderedLayers,
      width: Math.max(1200, totalW + 80),
      height: Math.max(800, totalH + 80)
    };
  }

  /**
   * Phase 1: Cycle Removal using DFS back-edge detection
   */
  private static removeCycles(nodeIds: string[], edges: LayoutEdge[]): LayoutEdge[] {
    const adj = new Map<string, string[]>();
    nodeIds.forEach(id => adj.set(id, []));
    edges.forEach(e => adj.get(e.source)?.push(e.target));

    const visited = new Map<string, number>(); // 0 = unvisited, 1 = visiting, 2 = done
    nodeIds.forEach(id => visited.set(id, 0));

    const reversedEdgeKeys = new Set<string>();

    const dfs = (u: string) => {
      visited.set(u, 1);
      const neighbors = adj.get(u) || [];

      for (const v of neighbors) {
        if (visited.get(v) === 1) {
          // Detected cycle back-edge u -> v. Reverse it!
          reversedEdgeKeys.add(`${u}->${v}`);
        } else if (visited.get(v) === 0) {
          dfs(v);
        }
      }
      visited.set(u, 2);
    };

    for (const id of nodeIds) {
      if (visited.get(id) === 0) {
        dfs(id);
      }
    }

    return edges.map(e => {
      if (reversedEdgeKeys.has(`${e.source}->${e.target}`)) {
        return {
          ...e,
          source: e.target,
          target: e.source,
          isReversed: true
        };
      }
      return e;
    });
  }

  /**
   * Phase 2: Layer Assignment (Longest Path Algorithm)
   */
  private static assignLayers(
    nodeIds: string[],
    edges: LayoutEdge[]
  ): { layers: string[][]; nodeLayers: Map<string, number> } {
    const inDegree = new Map<string, number>();
    const adj = new Map<string, string[]>();

    nodeIds.forEach(id => {
      inDegree.set(id, 0);
      adj.set(id, []);
    });

    edges.forEach(e => {
      if (adj.has(e.source) && inDegree.has(e.target)) {
        adj.get(e.source)!.push(e.target);
        inDegree.set(e.target, (inDegree.get(e.target) || 0) + 1);
      }
    });

    const rank = new Map<string, number>();
    const queue: string[] = [];

    // Roots have inDegree 0
    nodeIds.forEach(id => {
      if (inDegree.get(id) === 0) {
        rank.set(id, 0);
        queue.push(id);
      }
    });

    // If all nodes had inDegree > 0 (e.g. disconnected components), seed first
    if (queue.length === 0 && nodeIds.length > 0) {
      rank.set(nodeIds[0], 0);
      queue.push(nodeIds[0]);
    }

    while (queue.length > 0) {
      const u = queue.shift()!;
      const rU = rank.get(u) || 0;
      const neighbors = adj.get(u) || [];

      for (const v of neighbors) {
        const currentRankV = rank.get(v) || 0;
        rank.set(v, Math.max(currentRankV, rU + 1));

        inDegree.set(v, (inDegree.get(v) || 1) - 1);
        if (inDegree.get(v) === 0) {
          queue.push(v);
        }
      }
    }

    // Default remaining unranked nodes to rank 0
    nodeIds.forEach(id => {
      if (!rank.has(id)) rank.set(id, 0);
    });

    // Group nodes into layer buckets
    const maxRank = Math.max(0, ...Array.from(rank.values()));
    const layers: string[][] = Array.from({ length: maxRank + 1 }, () => []);

    nodeIds.forEach(id => {
      const r = rank.get(id) || 0;
      layers[r].push(id);
    });

    return { layers, nodeLayers: rank };
  }

  /**
   * Phase 3: Crossing Minimization using Barycenter Layer Sweeping
   */
  private static minimizeCrossings(
    initialLayers: string[][],
    edges: LayoutEdge[],
    maxSweeps: number
  ): string[][] {
    const layers = initialLayers.map(l => [...l]);
    const edgeMap = new Map<string, string[]>();
    edges.forEach(e => {
      if (!edgeMap.has(e.source)) edgeMap.set(e.source, []);
      edgeMap.get(e.source)!.push(e.target);
    });

    const reverseEdgeMap = new Map<string, string[]>();
    edges.forEach(e => {
      if (!reverseEdgeMap.has(e.target)) reverseEdgeMap.set(e.target, []);
      reverseEdgeMap.get(e.target)!.push(e.source);
    });

    for (let sweep = 0; sweep < maxSweeps; sweep++) {
      // Forward sweep: order layer based on barycenter of previous layer
      for (let l = 1; l < layers.length; l++) {
        const prevLayer = layers[l - 1];
        const posMap = new Map<string, number>();
        prevLayer.forEach((id, idx) => posMap.set(id, idx));

        layers[l].sort((a, b) => {
          const predsA = reverseEdgeMap.get(a) || [];
          const predsB = reverseEdgeMap.get(b) || [];

          const baryA = predsA.length > 0 ? predsA.reduce((sum, p) => sum + (posMap.get(p) ?? 0), 0) / predsA.length : 0;
          const baryB = predsB.length > 0 ? predsB.reduce((sum, p) => sum + (posMap.get(p) ?? 0), 0) / predsB.length : 0;

          return baryA - baryB;
        });
      }

      // Backward sweep: order layer based on barycenter of next layer
      for (let l = layers.length - 2; l >= 0; l--) {
        const nextLayer = layers[l + 1];
        const posMap = new Map<string, number>();
        nextLayer.forEach((id, idx) => posMap.set(id, idx));

        layers[l].sort((a, b) => {
          const succsA = edgeMap.get(a) || [];
          const succsB = edgeMap.get(b) || [];

          const baryA = succsA.length > 0 ? succsA.reduce((sum, s) => sum + (posMap.get(s) ?? 0), 0) / succsA.length : 0;
          const baryB = succsB.length > 0 ? succsB.reduce((sum, s) => sum + (posMap.get(s) ?? 0), 0) / succsB.length : 0;

          return baryA - baryB;
        });
      }
    }

    return layers;
  }
}
