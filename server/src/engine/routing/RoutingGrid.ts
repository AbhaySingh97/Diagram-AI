import { AABB, Point2D } from '../spatial/AABB';

export interface GridCell {
  x: number;
  y: number;
  isObstacle: boolean;
  cost: number;
  obstacleId?: string;
  wireCount: number;
}

export interface RoutingTerminal {
  id: string;
  nodeId: string;
  side: 'NORTH' | 'EAST' | 'SOUTH' | 'WEST';
  point: Point2D;
  gridX: number;
  gridY: number;
}

/**
 * High-Precision Discrete Manhattan Routing Grid
 * Discretizes diagram canvas into cells, marks node obstacles with clearance safety corridors,
 * and maintains dynamic congestion and wire-crossing cost heatmaps.
 */
export class RoutingGrid {
  public gridSize: number;
  public width: number;
  public height: number;
  public cols: number;
  public rows: number;

  private cells: Uint8Array; // 0 = free, 1 = obstacle, 2 = clearance
  private congestion: Uint8Array; // Count of wires passing through cell
  private terminals: Map<string, RoutingTerminal>;

  constructor(width: number, height: number, gridSize = 10) {
    this.gridSize = Math.max(4, gridSize);
    this.width = width;
    this.height = height;
    this.cols = Math.ceil(width / this.gridSize);
    this.rows = Math.ceil(height / this.gridSize);

    this.cells = new Uint8Array(this.cols * this.rows);
    this.congestion = new Uint8Array(this.cols * this.rows);
    this.terminals = new Map();
  }

  public worldToGrid(x: number, y: number): { gx: number; gy: number } {
    return {
      gx: Math.max(0, Math.min(this.cols - 1, Math.floor(x / this.gridSize))),
      gy: Math.max(0, Math.min(this.rows - 1, Math.floor(y / this.gridSize)))
    };
  }

  public gridToWorld(gx: number, gy: number): Point2D {
    return {
      x: gx * this.gridSize + this.gridSize / 2,
      y: gy * this.gridSize + this.gridSize / 2
    };
  }

  private getIndex(gx: number, gy: number): number {
    return gy * this.cols + gx;
  }

  public isValidGrid(gx: number, gy: number): boolean {
    return gx >= 0 && gx < this.cols && gy >= 0 && gy < this.rows;
  }

  public isPassable(gx: number, gy: number): boolean {
    if (!this.isValidGrid(gx, gy)) return false;
    return this.cells[this.getIndex(gx, gy)] === 0;
  }

  public isClearance(gx: number, gy: number): boolean {
    if (!this.isValidGrid(gx, gy)) return false;
    return this.cells[this.getIndex(gx, gy)] === 2;
  }

  /**
   * Registers a rectangular obstacle (e.g. node bounding box) with safety clearance margin.
   */
  public addObstacle(box: AABB, clearance = 12): void {
    // 1. Mark core obstacle box
    const coreMin = this.worldToGrid(box.minX, box.minY);
    const coreMax = this.worldToGrid(box.maxX, box.maxY);

    for (let gy = coreMin.gy; gy <= coreMax.gy; gy++) {
      for (let gx = coreMin.gx; gx <= coreMax.gx; gx++) {
        this.cells[this.getIndex(gx, gy)] = 1; // Strict obstacle
      }
    }

    // 2. Mark clearance corridor (higher path cost, but passable if terminal connection needed)
    if (clearance > 0) {
      const clearMin = this.worldToGrid(box.minX - clearance, box.minY - clearance);
      const clearMax = this.worldToGrid(box.maxX + clearance, box.maxY + clearance);

      for (let gy = clearMin.gy; gy <= clearMax.gy; gy++) {
        for (let gx = clearMin.gx; gx <= clearMax.gx; gx++) {
          const idx = this.getIndex(gx, gy);
          if (this.cells[idx] === 0) {
            this.cells[idx] = 2; // Clearance margin
          }
        }
      }
    }
  }

  /**
   * Registers a connection terminal on a node boundary perimeter.
   */
  public registerTerminal(
    terminalId: string,
    nodeId: string,
    side: 'NORTH' | 'EAST' | 'SOUTH' | 'WEST',
    point: Point2D
  ): RoutingTerminal {
    const { gx, gy } = this.worldToGrid(point.x, point.y);

    // Ensure the terminal cell itself is passable
    this.cells[this.getIndex(gx, gy)] = 0;

    const terminal: RoutingTerminal = {
      id: terminalId,
      nodeId,
      side,
      point,
      gridX: gx,
      gridY: gy
    };

    this.terminals.set(terminalId, terminal);
    return terminal;
  }

  public getTerminal(terminalId: string): RoutingTerminal | undefined {
    return this.terminals.get(terminalId);
  }

  /**
   * Increases congestion cost along routed cells to encourage wire dispersal.
   */
  public recordWirePath(gridPath: Array<{ gx: number; gy: number }>): void {
    for (const pt of gridPath) {
      if (this.isValidGrid(pt.gx, pt.gy)) {
        const idx = this.getIndex(pt.gx, pt.gy);
        if (this.congestion[idx] < 255) {
          this.congestion[idx]++;
        }
      }
    }
  }

  /**
   * Computes traversal cost for A* search based on cell status and congestion.
   */
  public getTraversalCost(gx: number, gy: number): number {
    if (!this.isValidGrid(gx, gy)) return Infinity;

    const idx = this.getIndex(gx, gy);
    const cellType = this.cells[idx];

    if (cellType === 1) return Infinity; // Blocked obstacle

    let cost = 1.0;
    if (cellType === 2) {
      cost += 4.0; // Penalty for moving through near-obstacle clearance
    }

    // Congestion penalty (wire-wire overlap deterrent)
    const cong = this.congestion[idx];
    if (cong > 0) {
      cost += cong * 3.5;
    }

    return cost;
  }
}
