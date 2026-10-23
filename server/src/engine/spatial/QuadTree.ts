import { AABB, Point2D } from './AABB';

export interface SpatialItem<T = any> {
  id: string;
  bounds: AABB;
  data?: T;
}

/**
 * High-Performance 2D QuadTree Spatial Index
 * Optimizes collision detection from O(N^2) to O(N log N) with recursive sub-node subdivision.
 */
export class QuadTree<T = any> {
  public boundary: AABB;
  public capacity: number;
  public maxDepth: number;
  public depth: number;

  public items: SpatialItem<T>[];
  public divided: boolean;

  public northWest?: QuadTree<T>;
  public northEast?: QuadTree<T>;
  public southWest?: QuadTree<T>;
  public southEast?: QuadTree<T>;

  constructor(boundary: AABB, capacity = 4, maxDepth = 8, depth = 0) {
    this.boundary = boundary;
    this.capacity = capacity;
    this.maxDepth = maxDepth;
    this.depth = depth;
    this.items = [];
    this.divided = false;
  }

  /**
   * Clears all items and collapses child partitions.
   */
  public clear(): void {
    this.items = [];
    this.divided = false;
    this.northWest = undefined;
    this.northEast = undefined;
    this.southWest = undefined;
    this.southEast = undefined;
  }

  /**
   * Subdivides the current node into 4 quadrant child trees.
   */
  private subdivide(): void {
    const x = this.boundary.x;
    const y = this.boundary.y;
    const w = this.boundary.width / 2;
    const h = this.boundary.height / 2;

    const nextDepth = this.depth + 1;

    this.northWest = new QuadTree<T>(new AABB(x, y, w, h), this.capacity, this.maxDepth, nextDepth);
    this.northEast = new QuadTree<T>(new AABB(x + w, y, w, h), this.capacity, this.maxDepth, nextDepth);
    this.southWest = new QuadTree<T>(new AABB(x, y + h, w, h), this.capacity, this.maxDepth, nextDepth);
    this.southEast = new QuadTree<T>(new AABB(x + w, y + h, w, h), this.capacity, this.maxDepth, nextDepth);

    this.divided = true;

    // Distribute existing items into child quadrants if they fit completely
    const remainingItems: SpatialItem<T>[] = [];

    for (const item of this.items) {
      const inserted = this.insertIntoChildren(item);
      if (!inserted) {
        remainingItems.push(item);
      }
    }

    this.items = remainingItems;
  }

  /**
   * Attempts to insert an item into one of the 4 child quadrants.
   */
  private insertIntoChildren(item: SpatialItem<T>): boolean {
    if (!this.divided) return false;

    if (this.northWest!.boundary.containsBox(item.bounds)) {
      return this.northWest!.insert(item);
    }
    if (this.northEast!.boundary.containsBox(item.bounds)) {
      return this.northEast!.insert(item);
    }
    if (this.southWest!.boundary.containsBox(item.bounds)) {
      return this.southWest!.insert(item);
    }
    if (this.southEast!.boundary.containsBox(item.bounds)) {
      return this.southEast!.insert(item);
    }

    return false;
  }

  /**
   * Inserts an item into the QuadTree.
   */
  public insert(item: SpatialItem<T>): boolean {
    if (!this.boundary.intersects(item.bounds)) {
      return false;
    }

    if (this.divided) {
      const insertedIntoChild = this.insertIntoChildren(item);
      if (insertedIntoChild) return true;
    }

    // If it doesn't fit into children, or tree is not yet divided:
    this.items.push(item);

    if (!this.divided && this.items.length > this.capacity && this.depth < this.maxDepth) {
      this.subdivide();
    }

    return true;
  }

  /**
   * Queries all items intersecting the specified range AABB.
   */
  public queryRange(range: AABB, found: SpatialItem<T>[] = []): SpatialItem<T>[] {
    if (!this.boundary.intersects(range)) {
      return found;
    }

    for (const item of this.items) {
      if (item.bounds.intersects(range)) {
        found.push(item);
      }
    }

    if (this.divided) {
      this.northWest!.queryRange(range, found);
      this.northEast!.queryRange(range, found);
      this.southWest!.queryRange(range, found);
      this.southEast!.queryRange(range, found);
    }

    return found;
  }

  /**
   * Returns all items containing the specified point.
   */
  public queryPoint(p: Point2D, found: SpatialItem<T>[] = []): SpatialItem<T>[] {
    if (!this.boundary.containsPoint(p)) {
      return found;
    }

    for (const item of this.items) {
      if (item.bounds.containsPoint(p)) {
        found.push(item);
      }
    }

    if (this.divided) {
      this.northWest!.queryPoint(p, found);
      this.northEast!.queryPoint(p, found);
      this.southWest!.queryPoint(p, found);
      this.southEast!.queryPoint(p, found);
    }

    return found;
  }

  /**
   * Discovers all intersecting collision pairs in O(N log N) without duplicate pairs (A,B and B,A).
   */
  public findCollisionPairs(): Array<{ a: SpatialItem<T>; b: SpatialItem<T> }> {
    const allItems: SpatialItem<T>[] = [];
    this.collectAllItems(allItems);

    const pairs: Array<{ a: SpatialItem<T>; b: SpatialItem<T> }> = [];
    const checkedPairs = new Set<string>();

    for (const item of allItems) {
      const candidates = this.queryRange(item.bounds);
      for (const candidate of candidates) {
        if (item.id === candidate.id) continue;

        const pairKey = [item.id, candidate.id].sort().join('::');
        if (checkedPairs.has(pairKey)) continue;
        checkedPairs.add(pairKey);

        if (item.bounds.intersects(candidate.bounds)) {
          pairs.push({ a: item, b: candidate });
        }
      }
    }

    return pairs;
  }

  /**
   * Collects all items stored in this tree node and its descendants.
   */
  public collectAllItems(out: SpatialItem<T>[]): void {
    for (const item of this.items) {
      out.push(item);
    }

    if (this.divided) {
      this.northWest!.collectAllItems(out);
      this.northEast!.collectAllItems(out);
      this.southWest!.collectAllItems(out);
      this.southEast!.collectAllItems(out);
    }
  }

  /**
   * Finds the k-nearest items to a target point.
   */
  public findKNearest(point: Point2D, k = 1): Array<{ item: SpatialItem<T>; distance: number }> {
    const allItems: SpatialItem<T>[] = [];
    this.collectAllItems(allItems);

    return allItems
      .map(item => {
        const dx = item.bounds.centerX - point.x;
        const dy = item.bounds.centerY - point.y;
        return {
          item,
          distance: Math.hypot(dx, dy)
        };
      })
      .sort((a, b) => a.distance - b.distance)
      .slice(0, k);
  }
}
