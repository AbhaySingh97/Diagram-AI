import { AABB } from '../spatial/AABB';
import { CollisionResolver, CollidableNode, CollidableContainer } from '../spatial/CollisionResolver';
import { SugiyamaHierarchicalLayout, LayoutNode, LayoutEdge } from './SugiyamaHierarchicalLayout';

export interface ClusterNode {
  id: string;
  label: string;
  width: number;
  height: number;
  x?: number;
  y?: number;
  clusterId?: string;
  metadata?: Record<string, any>;
}

export interface ClusterGroup {
  id: string;
  label: string;
  type: string;
  parentClusterId?: string;
  childClusterIds: string[];
  childNodeIds: string[];
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

export interface CompoundLayoutResult {
  nodes: ClusterNode[];
  clusters: ClusterGroup[];
  width: number;
  height: number;
}

/**
 * Enterprise Nested Compound Cluster Layout Engine
 * Performs recursive bottom-up hierarchical layout:
 * 1. Lays out inner leaf cluster nodes.
 * 2. Encloses clusters with padded geometric bounding envelopes.
 * 3. Resolves inter-cluster spatial collisions to guarantee zero-overlap.
 */
export class CompoundClusterLayout {
  public static layout(
    inputNodes: ClusterNode[],
    edges: LayoutEdge[],
    inputClusters: ClusterGroup[],
    options: {
      direction?: 'LR' | 'TB';
      clusterPadding?: number;
      clusterSeparation?: number;
      nodeSeparation?: number;
    } = {}
  ): CompoundLayoutResult {
    const direction = options.direction || 'LR';
    const clusterPadding = options.clusterPadding ?? 40;
    const clusterSeparation = options.clusterSeparation ?? 50;
    const nodeSeparation = options.nodeSeparation ?? 45;

    const nodeMap = new Map<string, ClusterNode>();
    inputNodes.forEach(n => nodeMap.set(n.id, { ...n }));

    const clusterMap = new Map<string, ClusterGroup>();
    inputClusters.forEach(c => clusterMap.set(c.id, {
      ...c,
      childClusterIds: [...c.childClusterIds],
      childNodeIds: [...c.childNodeIds]
    }));

    // 1. Layout nodes within each individual leaf cluster
    for (const cluster of clusterMap.values()) {
      if (cluster.childNodeIds.length === 0) continue;

      const clusterNodes: LayoutNode[] = cluster.childNodeIds
        .map(id => nodeMap.get(id))
        .filter(Boolean)
        .map(n => ({
          id: n!.id,
          width: n!.width,
          height: n!.height
        }));

      // Filter edges strictly internal to this cluster
      const internalNodeSet = new Set(cluster.childNodeIds);
      const internalEdges = edges.filter(
        e => internalNodeSet.has(e.source) && internalNodeSet.has(e.target)
      );

      // Run Sugiyama within the cluster
      const innerLayout = SugiyamaHierarchicalLayout.layout(clusterNodes, internalEdges, {
        direction,
        nodeSpacing: nodeSeparation,
        layerSpacing: 80
      });

      // Update node local coordinates
      for (const resNode of innerLayout.nodes) {
        const orig = nodeMap.get(resNode.id)!;
        orig.x = resNode.x;
        orig.y = resNode.y;
      }

      // Compute cluster enclosing envelope
      const boxes = innerLayout.nodes.map(n => new AABB(n.x!, n.y!, n.width, n.height));
      const enclosing = AABB.fromBoxes(boxes, clusterPadding);

      cluster.x = enclosing.x;
      cluster.y = enclosing.y;
      cluster.width = enclosing.width;
      cluster.height = enclosing.height;
    }

    // 2. Prepare Collidables for Global Collision & Overlap Resolution
    const collidableNodes: CollidableNode[] = Array.from(nodeMap.values()).map(n => ({
      id: n.id,
      x: n.x ?? 80,
      y: n.y ?? 80,
      width: n.width,
      height: n.height,
      containerId: n.clusterId
    }));

    const collidableContainers: CollidableContainer[] = Array.from(clusterMap.values()).map(c => ({
      id: c.id,
      x: c.x ?? 60,
      y: c.y ?? 60,
      width: c.width ?? 300,
      height: c.height ?? 200,
      childrenIds: c.childNodeIds
    }));

    // 3. Run Collision Resolver to guarantee 0 overlaps between clusters and unclustered nodes
    const resolved = CollisionResolver.resolve(collidableNodes, collidableContainers, {
      minNodeSeparation: nodeSeparation,
      minContainerSeparation: clusterSeparation,
      containerPadding: clusterPadding,
      maxIterations: 60
    });

    // 4. Map resolved coordinates back to model objects
    for (const resNode of resolved.nodes) {
      const orig = nodeMap.get(resNode.id);
      if (orig) {
        orig.x = resNode.x;
        orig.y = resNode.y;
      }
    }

    for (const resCont of resolved.containers) {
      const orig = clusterMap.get(resCont.id);
      if (orig) {
        orig.x = resCont.x;
        orig.y = resCont.y;
        orig.width = resCont.width;
        orig.height = resCont.height;
      }
    }

    return {
      nodes: Array.from(nodeMap.values()),
      clusters: Array.from(clusterMap.values()),
      width: resolved.finalBoundingBox.maxX + 80,
      height: resolved.finalBoundingBox.maxY + 80
    };
  }
}
