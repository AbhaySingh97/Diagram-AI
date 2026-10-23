import { Point2D, AABB } from './AABB';

/**
 * High-Precision 2D Convex Hull & Polygon Geometry Engine
 * Implements Andrew's Monotone Chain Algorithm to compute exact enclosing boundaries for compound containers.
 */
export class ConvexHull {
  /**
   * Computes the 2D Convex Hull of a set of points in O(N log N) time.
   * Returns vertices in counter-clockwise order.
   */
  public static compute(points: Point2D[]): Point2D[] {
    if (!points || points.length <= 1) {
      return points ? [...points] : [];
    }

    // Deduplicate points
    const uniqueMap = new Map<string, Point2D>();
    for (const p of points) {
      uniqueMap.set(`${p.x.toFixed(4)},${p.y.toFixed(4)}`, p);
    }
    const pts = Array.from(uniqueMap.values());

    if (pts.length <= 2) {
      return pts;
    }

    // Sort points lexicographically by X, then Y
    pts.sort((a, b) => {
      if (a.x === b.x) return a.y - b.y;
      return a.x - b.x;
    });

    // Cross product of OA and OB vectors: (A.x - O.x)*(B.y - O.y) - (A.y - O.y)*(B.x - O.x)
    const crossProduct = (o: Point2D, a: Point2D, b: Point2D): number => {
      return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    };

    // Build lower hull
    const lower: Point2D[] = [];
    for (let i = 0; i < pts.length; i++) {
      while (
        lower.length >= 2 &&
        crossProduct(lower[lower.length - 2], lower[lower.length - 1], pts[i]) <= 0
      ) {
        lower.pop();
      }
      lower.push(pts[i]);
    }

    // Build upper hull
    const upper: Point2D[] = [];
    for (let i = pts.length - 1; i >= 0; i--) {
      while (
        upper.length >= 2 &&
        crossProduct(upper[upper.length - 2], upper[upper.length - 1], pts[i]) <= 0
      ) {
        upper.pop();
      }
      upper.push(pts[i]);
    }

    // Concatenate lower and upper hulls (omit last point of each because it's repeated)
    lower.pop();
    upper.pop();

    return lower.concat(upper);
  }

  /**
   * Computes the 4 corners of an AABB.
   */
  public static getAABBCorners(box: AABB): Point2D[] {
    return [
      { x: box.minX, y: box.minY },
      { x: box.maxX, y: box.minY },
      { x: box.maxX, y: box.maxY },
      { x: box.minX, y: box.maxY }
    ];
  }

  /**
   * Computes the convex hull enclosing a collection of AABBs with additional safety padding.
   */
  public static computeFromBoxes(boxes: AABB[], padding = 20): Point2D[] {
    const allCorners: Point2D[] = [];
    for (const b of boxes) {
      allCorners.push(...this.getAABBCorners(b));
    }

    const hull = this.compute(allCorners);
    if (padding <= 0 || hull.length === 0) return hull;

    // Expand hull outward by padding distance from centroid
    const centroid = this.computeCentroid(hull);
    return hull.map(p => {
      const dx = p.x - centroid.x;
      const dy = p.y - centroid.y;
      const len = Math.hypot(dx, dy) || 1;
      return {
        x: p.x + (dx / len) * padding,
        y: p.y + (dy / len) * padding
      };
    });
  }

  /**
   * Computes the geometric centroid of a 2D polygon.
   */
  public static computeCentroid(vertices: Point2D[]): Point2D {
    if (!vertices || vertices.length === 0) return { x: 0, y: 0 };
    if (vertices.length === 1) return { ...vertices[0] };

    let signedArea = 0;
    let cx = 0;
    let cy = 0;

    for (let i = 0; i < vertices.length; i++) {
      const current = vertices[i];
      const next = vertices[(i + 1) % vertices.length];
      const a = current.x * next.y - next.x * current.y;
      signedArea += a;
      cx += (current.x + next.x) * a;
      cy += (current.y + next.y) * a;
    }

    signedArea *= 0.5;
    if (Math.abs(signedArea) < 1e-7) {
      // Fallback to simple average for degenerate line-polygons
      let sumX = 0;
      let sumY = 0;
      for (const v of vertices) {
        sumX += v.x;
        sumY += v.y;
      }
      return { x: sumX / vertices.length, y: sumY / vertices.length };
    }

    return {
      x: cx / (6 * signedArea),
      y: cy / (6 * signedArea)
    };
  }

  /**
   * Generates an SVG path string for a closed polygon with rounded corners.
   */
  public static toSvgPath(vertices: Point2D[], cornerRadius = 8): string {
    if (!vertices || vertices.length === 0) return '';
    if (vertices.length === 1) return `M ${vertices[0].x} ${vertices[0].y}`;
    if (vertices.length === 2) return `M ${vertices[0].x} ${vertices[0].y} L ${vertices[1].x} ${vertices[1].y} Z`;

    let path = '';
    const n = vertices.length;

    for (let i = 0; i < n; i++) {
      const prev = vertices[(i - 1 + n) % n];
      const curr = vertices[i];
      const next = vertices[(i + 1) % n];

      const dx1 = curr.x - prev.x;
      const dy1 = curr.y - prev.y;
      const len1 = Math.hypot(dx1, dy1) || 1;

      const dx2 = next.x - curr.x;
      const dy2 = next.y - curr.y;
      const len2 = Math.hypot(dx2, dy2) || 1;

      const r = Math.min(cornerRadius, len1 / 2, len2 / 2);

      const startX = curr.x - (dx1 / len1) * r;
      const startY = curr.y - (dy1 / len1) * r;
      const endX = curr.x + (dx2 / len2) * r;
      const endY = curr.y + (dy2 / len2) * r;

      if (i === 0) {
        path += `M ${startX} ${startY}`;
      } else {
        path += ` L ${startX} ${startY}`;
      }

      path += ` Q ${curr.x} ${curr.y} ${endX} ${endY}`;
    }

    path += ' Z';
    return path;
  }
}
