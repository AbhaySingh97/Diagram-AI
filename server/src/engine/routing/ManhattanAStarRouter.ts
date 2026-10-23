import { Point2D } from '../spatial/AABB';
import { RoutingGrid, RoutingTerminal } from './RoutingGrid';

export interface RouteWaypoints {
  path: Point2D[];
  length: number;
  bendsCount: number;
  svgPathData: string;
}

interface AStarNode {
  gx: number;
  gy: number;
  dirX: number; // -1, 0, 1
  dirY: number; // -1, 0, 1
  g: number;
  h: number;
  f: number;
  parent?: AStarNode;
}

/**
 * Enterprise Obstacle-Avoiding Manhattan Orthogonal Wire Router
 * Computes optimal orthogonal routes using multi-criteria A* search,
 * penalizing unnecessary 90° turns, avoiding obstacles and near-node clearance margins.
 */
export class ManhattanAStarRouter {
  public static route(
    grid: RoutingGrid,
    startTerminal: RoutingTerminal,
    endTerminal: RoutingTerminal,
    options: {
      bendPenalty?: number;
      maxSearchIterations?: number;
      cornerRadius?: number;
    } = {}
  ): RouteWaypoints {
    const bendPenalty = options.bendPenalty ?? 15.0;
    const maxIterations = options.maxSearchIterations ?? 15000;
    const cornerRadius = options.cornerRadius ?? 8;

    const startX = startTerminal.gridX;
    const startY = startTerminal.gridY;
    const targetX = endTerminal.gridX;
    const targetY = endTerminal.gridY;

    // Determine initial departure direction from terminal face
    const initialDir = this.getSideDirection(startTerminal.side);
    const targetDir = this.getSideDirection(endTerminal.side);

    // Min-heap or sorted open set
    const openSet: AStarNode[] = [];
    const closedSet = new Uint8Array(grid.cols * grid.rows);

    const startNode: AStarNode = {
      gx: startX,
      gy: startY,
      dirX: initialDir.dx,
      dirY: initialDir.dy,
      g: 0,
      h: this.manhattanDistance(startX, startY, targetX, targetY),
      f: 0
    };
    startNode.f = startNode.g + startNode.h;
    openSet.push(startNode);

    // Cardinal neighbor moves: Right, Down, Left, Up
    const neighbors = [
      { dx: 1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: -1, dy: 0 },
      { dx: 0, dy: -1 }
    ];

    let currentTargetNode: AStarNode | null = null;
    let iterations = 0;

    while (openSet.length > 0 && iterations < maxIterations) {
      iterations++;

      // Pop lowest f score
      openSet.sort((a, b) => a.f - b.f);
      const current = openSet.shift()!;

      // Check if reached target
      if (current.gx === targetX && current.gy === targetY) {
        currentTargetNode = current;
        break;
      }

      const currentIdx = current.gy * grid.cols + current.gx;
      closedSet[currentIdx] = 1;

      for (const n of neighbors) {
        const nx = current.gx + n.dx;
        const ny = current.gy + n.dy;

        // Don't reverse backwards into previous cell
        if (n.dx === -current.dirX && n.dy === -current.dirY && (current.dirX !== 0 || current.dirY !== 0)) {
          continue;
        }

        if (!grid.isValidGrid(nx, ny)) continue;

        const neighborIdx = ny * grid.cols + nx;
        if (closedSet[neighborIdx] === 1) continue;

        // Allow target cell even if marked
        const isTargetCell = nx === targetX && ny === targetY;
        const stepCost = isTargetCell ? 1.0 : grid.getTraversalCost(nx, ny);
        if (stepCost === Infinity) continue;

        // Bend penalty if changing orthogonal direction
        const isTurn = current.dirX !== 0 || current.dirY !== 0 ? n.dx !== current.dirX || n.dy !== current.dirY : false;
        const turnCost = isTurn ? bendPenalty : 0;

        // Departure alignment reward for starting terminal
        let terminalAlignmentPenalty = 0;
        if (current.gx === startX && current.gy === startY) {
          if (n.dx !== initialDir.dx || n.dy !== initialDir.dy) {
            terminalAlignmentPenalty = 20.0;
          }
        }

        const tentativeG = current.g + stepCost + turnCost + terminalAlignmentPenalty;

        // Check if a better path to neighbor already exists in openSet
        const existing = openSet.find(o => o.gx === nx && o.gy === ny);
        if (existing) {
          if (tentativeG < existing.g) {
            existing.g = tentativeG;
            existing.f = tentativeG + existing.h;
            existing.dirX = n.dx;
            existing.dirY = n.dy;
            existing.parent = current;
          }
        } else {
          const h = this.manhattanDistance(nx, ny, targetX, targetY);
          openSet.push({
            gx: nx,
            gy: ny,
            dirX: n.dx,
            dirY: n.dy,
            g: tentativeG,
            h,
            f: tentativeG + h,
            parent: current
          });
        }
      }
    }

    // Reconstruct path
    let gridPoints: Array<{ gx: number; gy: number }> = [];
    if (currentTargetNode) {
      let curr: AStarNode | undefined = currentTargetNode;
      while (curr) {
        gridPoints.push({ gx: curr.gx, gy: curr.gy });
        curr = curr.parent;
      }
      gridPoints.reverse();
    } else {
      // Fallback: direct Manhattan route if space was completely choked
      gridPoints = this.createDirectManhattanGridPath(startX, startY, targetX, targetY);
    }

    // Record wire path to distribute congestion
    grid.recordWirePath(gridPoints);

    // Convert grid points to world points and compact collinear segments
    const rawWorldPoints = gridPoints.map(p => grid.gridToWorld(p.gx, p.gy));
    // Exact snap to terminal contact points at ends
    rawWorldPoints[0] = { ...startTerminal.point };
    rawWorldPoints[rawWorldPoints.length - 1] = { ...endTerminal.point };

    const compactedPoints = this.compactCollinear(rawWorldPoints);
    const bendsCount = Math.max(0, compactedPoints.length - 2);
    const length = this.calculateTotalLength(compactedPoints);
    const svgPathData = this.buildRoundedSvgPath(compactedPoints, cornerRadius);

    return {
      path: compactedPoints,
      length,
      bendsCount,
      svgPathData
    };
  }

  private static getSideDirection(side: 'NORTH' | 'EAST' | 'SOUTH' | 'WEST'): { dx: number; dy: number } {
    switch (side) {
      case 'NORTH': return { dx: 0, dy: -1 };
      case 'EAST': return { dx: 1, dy: 0 };
      case 'SOUTH': return { dx: 0, dy: 1 };
      case 'WEST': return { dx: -1, dy: 0 };
    }
  }

  private static manhattanDistance(x1: number, y1: number, x2: number, y2: number): number {
    return Math.abs(x1 - x2) + Math.abs(y1 - y2);
  }

  private static createDirectManhattanGridPath(
    sx: number,
    sy: number,
    tx: number,
    ty: number
  ): Array<{ gx: number; gy: number }> {
    const pts: Array<{ gx: number; gy: number }> = [];
    const midX = Math.round((sx + tx) / 2);

    // Horizontal to midX
    const stepX = sx < midX ? 1 : -1;
    for (let x = sx; x !== midX; x += stepX) pts.push({ gx: x, gy: sy });

    // Vertical to ty
    const stepY = sy < ty ? 1 : -1;
    for (let y = sy; y !== ty; y += stepY) pts.push({ gx: midX, gy: y });

    // Horizontal to tx
    const stepX2 = midX < tx ? 1 : -1;
    for (let x = midX; x !== tx; x += stepX2) pts.push({ gx: x, gy: ty });

    pts.push({ gx: tx, gy: ty });
    return pts;
  }

  /**
   * Removes redundant points lying on the same line segment.
   */
  public static compactCollinear(points: Point2D[]): Point2D[] {
    if (points.length <= 2) return points;

    const result: Point2D[] = [points[0]];

    for (let i = 1; i < points.length - 1; i++) {
      const prev = result[result.length - 1];
      const curr = points[i];
      const next = points[i + 1];

      const dx1 = curr.x - prev.x;
      const dy1 = curr.y - prev.y;
      const dx2 = next.x - curr.x;
      const dy2 = next.y - curr.y;

      // Check if both segments are collinear (horizontal or vertical)
      const isCollinearX = Math.abs(dy1) < 0.01 && Math.abs(dy2) < 0.01;
      const isCollinearY = Math.abs(dx1) < 0.01 && Math.abs(dx2) < 0.01;

      if (!isCollinearX && !isCollinearY) {
        result.push(curr);
      }
    }

    result.push(points[points.length - 1]);
    return result;
  }

  public static calculateTotalLength(points: Point2D[]): number {
    let len = 0;
    for (let i = 0; i < points.length - 1; i++) {
      len += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    }
    return len;
  }

  /**
   * Generates rounded SVG Manhattan path (M... L... Q... L...)
   */
  public static buildRoundedSvgPath(points: Point2D[], cornerRadius = 8): string {
    if (!points || points.length < 2) return '';
    if (points.length === 2) {
      return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
    }

    let d = `M ${points[0].x} ${points[0].y}`;

    for (let i = 1; i < points.length - 1; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const next = points[i + 1];

      const dx1 = curr.x - prev.x;
      const dy1 = curr.y - prev.y;
      const len1 = Math.hypot(dx1, dy1);

      const dx2 = next.x - curr.x;
      const dy2 = next.y - curr.y;
      const len2 = Math.hypot(dx2, dy2);

      const r = Math.min(cornerRadius, len1 / 2, len2 / 2);

      if (r < 1) {
        d += ` L ${curr.x} ${curr.y}`;
        continue;
      }

      const startX = curr.x - (dx1 / len1) * r;
      const startY = curr.y - (dy1 / len1) * r;
      const endX = curr.x + (dx2 / len2) * r;
      const endY = curr.y + (dy2 / len2) * r;

      d += ` L ${startX} ${startY}`;
      d += ` Q ${curr.x} ${curr.y} ${endX} ${endY}`;
    }

    const last = points[points.length - 1];
    d += ` L ${last.x} ${last.y}`;
    return d;
  }
}
