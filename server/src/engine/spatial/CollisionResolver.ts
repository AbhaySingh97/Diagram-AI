import { AABB } from './AABB';
import { QuadTree, SpatialItem } from './QuadTree';

export interface CollidableNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  containerId?: string;
  isFixed?: boolean;
}

export interface CollidableContainer {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  childrenIds: string[];
}

export interface CollisionResolutionResult {
  nodes: CollidableNode[];
  containers: CollidableContainer[];
  iterationsRun: number;
  overlapsResolved: number;
  finalBoundingBox: AABB;
}

/**
 * Enterprise Zero-Collision Physics & Spatial Relaxation Solver
 * Iteratively resolves overlapping bounding boxes using minimum penetration vectors,
 * spring-damper separation dynamics, and strict hierarchical boundary containment.
 */
export class CollisionResolver {
  public static resolve(
    inputNodes: CollidableNode[],
    inputContainers: CollidableContainer[] = [],
    options: {
      minNodeSeparation?: number;
      minContainerSeparation?: number;
      containerPadding?: number;
      maxIterations?: number;
      dampingFactor?: number;
    } = {}
  ): CollisionResolutionResult {
    const minNodeSep = options.minNodeSeparation ?? 24;
    const minContSep = options.minContainerSeparation ?? 36;
    const contPadding = options.containerPadding ?? 32;
    const maxIterations = options.maxIterations ?? 50;
    const damping = options.dampingFactor ?? 0.85;

    // Clone inputs to avoid mutating external state
    const nodes: CollidableNode[] = inputNodes.map(n => ({ ...n }));
    const containers: CollidableContainer[] = inputContainers.map(c => ({
      ...c,
      childrenIds: [...c.childrenIds]
    }));

    const nodeMap = new Map<string, CollidableNode>();
    nodes.forEach(n => nodeMap.set(n.id, n));

    let totalOverlapsResolved = 0;
    let iterations = 0;

    for (let iter = 0; iter < maxIterations; iter++) {
      iterations++;
      let overlapCountInIter = 0;

      // 1. Build QuadTree for current node positions
      const overallBox = this.computeOverallBounds(nodes, containers, 100);
      const quadTree = new QuadTree<CollidableNode>(overallBox, 4, 8);

      for (const node of nodes) {
        quadTree.insert({
          id: node.id,
          bounds: new AABB(node.x, node.y, node.width, node.height).pad(minNodeSep / 2),
          data: node
        });
      }

      // 2. Detect & Resolve Node-to-Node Overlaps
      const collisionPairs = quadTree.findCollisionPairs();

      for (const pair of collisionPairs) {
        const nodeA = nodeMap.get(pair.a.id)!;
        const nodeB = nodeMap.get(pair.b.id)!;

        // Skip if both nodes are fixed
        if (nodeA.isFixed && nodeB.isFixed) continue;

        const boxA = new AABB(nodeA.x, nodeA.y, nodeA.width, nodeA.height);
        const boxB = new AABB(nodeB.x, nodeB.y, nodeB.width, nodeB.height);

        const penetration = boxA.getPenetrationVector(boxB);
        if (penetration && penetration.depth > 0) {
          overlapCountInIter++;
          totalOverlapsResolved++;

          const separationDistance = penetration.depth + minNodeSep;
          const normalX = penetration.dx !== 0 ? Math.sign(penetration.dx) : 1;
          const normalY = penetration.dy !== 0 ? Math.sign(penetration.dy) : 0;

          const shiftMagnitude = (separationDistance / 2) * damping;

          if (!nodeA.isFixed && !nodeB.isFixed) {
            nodeA.x += normalX * shiftMagnitude;
            nodeA.y += normalY * shiftMagnitude;
            nodeB.x -= normalX * shiftMagnitude;
            nodeB.y -= normalY * shiftMagnitude;
          } else if (!nodeA.isFixed && nodeB.isFixed) {
            nodeA.x += normalX * separationDistance * damping;
            nodeA.y += normalY * separationDistance * damping;
          } else if (nodeA.isFixed && !nodeB.isFixed) {
            nodeB.x -= normalX * separationDistance * damping;
            nodeB.y -= normalY * separationDistance * damping;
          }
        }
      }

      // 3. Update Container Envelopes to strictly enclose their children
      for (const container of containers) {
        const children = container.childrenIds
          .map(id => nodeMap.get(id))
          .filter(Boolean) as CollidableNode[];

        if (children.length > 0) {
          const childBoxes = children.map(c => new AABB(c.x, c.y, c.width, c.height));
          const enclosing = AABB.fromBoxes(childBoxes, contPadding);

          container.x = enclosing.x;
          container.y = enclosing.y;
          container.width = enclosing.width;
          container.height = enclosing.height;
        }
      }

      // 4. Resolve Container-to-Container Overlaps
      for (let i = 0; i < containers.length; i++) {
        for (let j = i + 1; j < containers.length; j++) {
          const cA = containers[i];
          const cB = containers[j];

          const boxA = new AABB(cA.x, cA.y, cA.width, cA.height);
          const boxB = new AABB(cB.x, cB.y, cB.width, cB.height);

          const pen = boxA.getPenetrationVector(boxB);
          if (pen && pen.depth > 0) {
            overlapCountInIter++;
            totalOverlapsResolved++;

            const sepDist = (pen.depth + minContSep) / 2;
            const dirX = pen.dx !== 0 ? Math.sign(pen.dx) : 1;
            const dirY = pen.dy !== 0 ? Math.sign(pen.dy) : 0;

            const shiftAX = dirX * sepDist * damping;
            const shiftAY = dirY * sepDist * damping;
            const shiftBX = -dirX * sepDist * damping;
            const shiftBY = -dirY * sepDist * damping;

            // Shift container A and all its children
            cA.x += shiftAX;
            cA.y += shiftAY;
            for (const childId of cA.childrenIds) {
              const child = nodeMap.get(childId);
              if (child && !child.isFixed) {
                child.x += shiftAX;
                child.y += shiftAY;
              }
            }

            // Shift container B and all its children
            cB.x += shiftBX;
            cB.y += shiftBY;
            for (const childId of cB.childrenIds) {
              const child = nodeMap.get(childId);
              if (child && !child.isFixed) {
                child.x += shiftBX;
                child.y += shiftBY;
              }
            }
          }
        }
      }

      // If zero overlaps were detected in this iteration, we have reached steady equilibrium
      if (overlapCountInIter === 0) {
        break;
      }
    }

    // 5. Final Normalization: Shift everything so minX, minY starts at a positive origin (e.g. 60, 60)
    this.normalizeCoordinates(nodes, containers, 60, 60);

    const finalBoundingBox = this.computeOverallBounds(nodes, containers, 40);

    return {
      nodes,
      containers,
      iterationsRun: iterations,
      overlapsResolved: totalOverlapsResolved,
      finalBoundingBox
    };
  }

  /**
   * Translates all elements so that the diagram's top-left corner is placed at (targetOriginX, targetOriginY).
   */
  public static normalizeCoordinates(
    nodes: CollidableNode[],
    containers: CollidableContainer[],
    targetOriginX = 60,
    targetOriginY = 60
  ): void {
    if (nodes.length === 0 && containers.length === 0) return;

    let minX = Infinity;
    let minY = Infinity;

    for (const n of nodes) {
      if (n.x < minX) minX = n.x;
      if (n.y < minY) minY = n.y;
    }

    for (const c of containers) {
      if (c.x < minX) minX = c.x;
      if (c.y < minY) minY = c.y;
    }

    const shiftX = targetOriginX - minX;
    const shiftY = targetOriginY - minY;

    for (const n of nodes) {
      n.x = Math.round(n.x + shiftX);
      n.y = Math.round(n.y + shiftY);
    }

    for (const c of containers) {
      c.x = Math.round(c.x + shiftX);
      c.y = Math.round(c.y + shiftY);
    }
  }

  /**
   * Computes the bounding box covering all nodes and containers with padding.
   */
  private static computeOverallBounds(
    nodes: CollidableNode[],
    containers: CollidableContainer[],
    padding = 60
  ): AABB {
    const boxes: AABB[] = [];
    nodes.forEach(n => boxes.push(new AABB(n.x, n.y, n.width, n.height)));
    containers.forEach(c => boxes.push(new AABB(c.x, c.y, c.width, c.height)));

    if (boxes.length === 0) {
      return new AABB(0, 0, 1920, 1080);
    }

    return AABB.fromBoxes(boxes, padding);
  }
}
