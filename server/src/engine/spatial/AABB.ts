/**
 * High-Precision 2D Axis-Aligned Bounding Box (AABB) & Vector Math Engine
 * Used for zero-collision spatial indexing, intersection testing, and penetration resolution.
 */

export interface Point2D {
  x: number;
  y: number;
}

export interface Size2D {
  width: number;
  height: number;
}

export interface PenetrationVector {
  dx: number;
  dy: number;
  depth: number;
}

export class AABB {
  public x: number;
  public y: number;
  public width: number;
  public height: number;

  constructor(x: number, y: number, width: number, height: number) {
    this.x = x;
    this.y = y;
    this.width = Math.max(0, width);
    this.height = Math.max(0, height);
  }

  public get minX(): number {
    return this.x;
  }

  public get minY(): number {
    return this.y;
  }

  public get maxX(): number {
    return this.x + this.width;
  }

  public get maxY(): number {
    return this.y + this.height;
  }

  public get centerX(): number {
    return this.x + this.width / 2;
  }

  public get centerY(): number {
    return this.y + this.height / 2;
  }

  public get center(): Point2D {
    return { x: this.centerX, y: this.centerY };
  }

  public get area(): number {
    return this.width * this.height;
  }

  public clone(): AABB {
    return new AABB(this.x, this.y, this.width, this.height);
  }

  /**
   * Expands the bounding box uniformly by a padding margin on all sides.
   */
  public pad(padding: number): AABB {
    return new AABB(
      this.x - padding,
      this.y - padding,
      this.width + padding * 2,
      this.height + padding * 2
    );
  }

  /**
   * Expands the bounding box by asymmetrical margins: top, right, bottom, left.
   */
  public padExt(top: number, right: number, bottom: number, left: number): AABB {
    return new AABB(
      this.x - left,
      this.y - top,
      this.width + left + right,
      this.height + top + bottom
    );
  }

  /**
   * Checks if this bounding box intersects with another AABB.
   */
  public intersects(other: AABB): boolean {
    return (
      this.minX < other.maxX &&
      this.maxX > other.minX &&
      this.minY < other.maxY &&
      this.maxY > other.minY
    );
  }

  /**
   * Checks if a point lies strictly inside or on the boundary of this AABB.
   */
  public containsPoint(p: Point2D): boolean {
    return (
      p.x >= this.minX &&
      p.x <= this.maxX &&
      p.y >= this.minY &&
      p.y <= this.maxY
    );
  }

  /**
   * Checks if another AABB is completely enclosed within this AABB.
   */
  public containsBox(other: AABB): boolean {
    return (
      other.minX >= this.minX &&
      other.maxX <= this.maxX &&
      other.minY >= this.minY &&
      other.maxY <= this.maxY
    );
  }

  /**
   * Computes the intersection rectangle of two AABBs. Returns null if they do not intersect.
   */
  public getIntersection(other: AABB): AABB | null {
    if (!this.intersects(other)) return null;

    const ix = Math.max(this.minX, other.minX);
    const iy = Math.max(this.minY, other.minY);
    const iw = Math.min(this.maxX, other.maxX) - ix;
    const ih = Math.min(this.maxY, other.maxY) - iy;

    return new AABB(ix, iy, iw, ih);
  }

  /**
   * Computes the smallest AABB that completely encloses both bounding boxes (Union).
   */
  public union(other: AABB): AABB {
    const minX = Math.min(this.minX, other.minX);
    const minY = Math.min(this.minY, other.minY);
    const maxX = Math.max(this.maxX, other.maxX);
    const maxY = Math.max(this.maxY, other.maxY);

    return new AABB(minX, minY, maxX - minX, maxY - minY);
  }

  /**
   * Calculates the minimum translation penetration vector needed to separate two overlapping AABBs.
   * Resolves along the axis of minimum penetration.
   */
  public getPenetrationVector(other: AABB): PenetrationVector | null {
    if (!this.intersects(other)) return null;

    const overlapLeft = this.maxX - other.minX;
    const overlapRight = other.maxX - this.minX;
    const overlapTop = this.maxY - other.minY;
    const overlapBottom = other.maxY - this.minY;

    const minXOverlap = overlapLeft < overlapRight ? -overlapLeft : overlapRight;
    const minYOverlap = overlapTop < overlapBottom ? -overlapTop : overlapBottom;

    if (Math.abs(minXOverlap) < Math.abs(minYOverlap)) {
      return {
        dx: minXOverlap,
        dy: 0,
        depth: Math.abs(minXOverlap)
      };
    } else {
      return {
        dx: 0,
        dy: minYOverlap,
        depth: Math.abs(minYOverlap)
      };
    }
  }

  /**
   * Computes Euclidean distance between this box's center and another box's center.
   */
  public distanceTo(other: AABB): number {
    const dx = this.centerX - other.centerX;
    const dy = this.centerY - other.centerY;
    return Math.hypot(dx, dy);
  }

  /**
   * Computes minimum edge-to-edge separation distance. Returns 0 if overlapping.
   */
  public edgeDistanceTo(other: AABB): number {
    const dx = Math.max(0, Math.max(this.minX - other.maxX, other.minX - this.maxX));
    const dy = Math.max(0, Math.max(this.minY - other.maxY, other.minY - this.maxY));
    return Math.hypot(dx, dy);
  }

  /**
   * Projects a point onto the boundary perimeter of this AABB (useful for pin/port clamping).
   */
  public clampPointToPerimeter(p: Point2D): Point2D {
    // If point is outside, clamp to nearest border
    const clampedX = Math.max(this.minX, Math.min(this.maxX, p.x));
    const clampedY = Math.max(this.minY, Math.min(this.maxY, p.y));

    // If point was strictly inside, snap to nearest border edge
    if (clampedX > this.minX && clampedX < this.maxX && clampedY > this.minY && clampedY < this.maxY) {
      const dLeft = clampedX - this.minX;
      const dRight = this.maxX - clampedX;
      const dTop = clampedY - this.minY;
      const dBottom = this.maxY - clampedY;

      const minDistance = Math.min(dLeft, dRight, dTop, dBottom);
      if (minDistance === dLeft) return { x: this.minX, y: clampedY };
      if (minDistance === dRight) return { x: this.maxX, y: clampedY };
      if (minDistance === dTop) return { x: clampedX, y: this.minY };
      return { x: clampedX, y: this.maxY };
    }

    return { x: clampedX, y: clampedY };
  }

  /**
   * Creates an AABB enclosing an array of 2D points.
   */
  public static fromPoints(points: Point2D[], padding = 0): AABB {
    if (!points || points.length === 0) {
      return new AABB(0, 0, 0, 0);
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    return new AABB(
      minX - padding,
      minY - padding,
      Math.max(0, maxX - minX + padding * 2),
      Math.max(0, maxY - minY + padding * 2)
    );
  }

  /**
   * Creates an AABB enclosing a collection of other AABBs.
   */
  public static fromBoxes(boxes: AABB[], padding = 0): AABB {
    if (!boxes || boxes.length === 0) {
      return new AABB(0, 0, 0, 0);
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const b of boxes) {
      if (b.minX < minX) minX = b.minX;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxY > maxY) maxY = b.maxY;
    }

    return new AABB(
      minX - padding,
      minY - padding,
      Math.max(0, maxX - minX + padding * 2),
      Math.max(0, maxY - minY + padding * 2)
    );
  }
}
