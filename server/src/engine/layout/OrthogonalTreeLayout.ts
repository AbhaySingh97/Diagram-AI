import { Point2D } from '../spatial/AABB';

export interface TreeNode {
  id: string;
  label: string;
  width: number;
  height: number;
  childrenIds: string[];
  x?: number;
  y?: number;
}

export interface TreeLayoutResult {
  nodes: TreeNode[];
  edges: Array<{ source: string; target: string; waypoints: Point2D[] }>;
  width: number;
  height: number;
}

/**
 * Enterprise Reingold-Tilford Orthogonal Tree Layout Engine
 * Computes optimal, non-overlapping subtree placements with centered parents and orthogonal branch trunks.
 */
export class OrthogonalTreeLayout {
  public static layout(
    nodes: TreeNode[],
    rootId: string,
    options: {
      siblingSpacing?: number;
      levelSpacing?: number;
      direction?: 'TB' | 'LR';
    } = {}
  ): TreeLayoutResult {
    const siblingSpacing = options.siblingSpacing ?? 50;
    const levelSpacing = options.levelSpacing ?? 100;
    const direction = options.direction ?? 'TB';

    const nodeMap = new Map<string, TreeNode>();
    nodes.forEach(n => nodeMap.set(n.id, { ...n }));

    if (!nodeMap.has(rootId)) {
      throw new Error(`Root node '${rootId}' not found in node collection.`);
    }

    // 1. Post-order traversal to calculate subtree bounding widths
    const subtreeWidths = new Map<string, number>();

    const computeSubtreeWidth = (currId: string): number => {
      const node = nodeMap.get(currId)!;
      if (node.childrenIds.length === 0) {
        subtreeWidths.set(currId, node.width);
        return node.width;
      }

      let totalChildrenWidth = 0;
      for (const childId of node.childrenIds) {
        totalChildrenWidth += computeSubtreeWidth(childId) + siblingSpacing;
      }
      totalChildrenWidth -= siblingSpacing;

      const w = Math.max(node.width, totalChildrenWidth);
      subtreeWidths.set(currId, w);
      return w;
    };

    computeSubtreeWidth(rootId);

    // 2. Pre-order traversal to place parents and distribute children
    const edges: Array<{ source: string; target: string; waypoints: Point2D[] }> = [];

    const placeSubtree = (currId: string, leftX: number, depth: number) => {
      const node = nodeMap.get(currId)!;
      const subWidth = subtreeWidths.get(currId)!;

      // Center parent within subtree width
      node.x = leftX + (subWidth - node.width) / 2;
      node.y = 80 + depth * (node.height + levelSpacing);

      let currentChildLeft = leftX;
      for (const childId of node.childrenIds) {
        const childNode = nodeMap.get(childId)!;
        const childSubWidth = subtreeWidths.get(childId)!;

        placeSubtree(childId, currentChildLeft, depth + 1);

        // Generate orthogonal branch trunk (parent bottom -> mid -> child top)
        const parentExit: Point2D = {
          x: (node.x ?? 0) + node.width / 2,
          y: (node.y ?? 0) + node.height
        };
        const childEntry: Point2D = {
          x: (childNode.x ?? 0) + childNode.width / 2,
          y: childNode.y ?? 0
        };
        const midY = (parentExit.y + childEntry.y) / 2;

        edges.push({
          source: currId,
          target: childId,
          waypoints: [
            parentExit,
            { x: parentExit.x, y: midY },
            { x: childEntry.x, y: midY },
            childEntry
          ]
        });

        currentChildLeft += childSubWidth + siblingSpacing;
      }
    };

    placeSubtree(rootId, 80, 0);

    // If direction is LR (Horizontal), transpose X and Y coordinates
    if (direction === 'LR') {
      for (const node of nodeMap.values()) {
        const tempX = node.x!;
        node.x = node.y!;
        node.y = tempX;
      }
      for (const e of edges) {
        e.waypoints = e.waypoints.map(p => ({ x: p.y, y: p.x }));
      }
    }

    let maxX = 0;
    let maxY = 0;
    for (const node of nodeMap.values()) {
      if (node.x! + node.width > maxX) maxX = node.x! + node.width;
      if (node.y! + node.height > maxY) maxY = node.y! + node.height;
    }

    return {
      nodes: Array.from(nodeMap.values()),
      edges,
      width: Math.max(1200, maxX + 80),
      height: Math.max(800, maxY + 80)
    };
  }
}
