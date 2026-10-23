import { Point2D, AABB } from '../spatial/AABB';

export interface PinAllocation {
  side: 'NORTH' | 'EAST' | 'SOUTH' | 'WEST';
  point: Point2D;
  portIndex: number;
  totalPortsOnSide: number;
}

export interface NodePortRequest {
  nodeId: string;
  nodeBounds: AABB;
  otherNodeBounds: AABB;
  isSource: boolean;
}

/**
 * Enterprise Dynamic Port Pin Allocator
 * Automatically determines optimal face terminals (N/E/S/W) and computes evenly spaced port coordinates
 * to prevent multiple wires from bunching or overlapping at the same exit point.
 */
export class PortPinAllocator {
  /**
   * Allocates optimal cardinal ports and offsets for a collection of edges connecting nodes.
   */
  public static allocatePorts(
    nodes: Map<string, AABB>,
    connections: Array<{ id: string; source: string; target: string }>
  ): Map<string, { sourcePin: PinAllocation; targetPin: PinAllocation }> {
    const sideUsage = new Map<string, { [key in 'NORTH' | 'EAST' | 'SOUTH' | 'WEST']: string[] }>();

    for (const [nodeId] of nodes) {
      sideUsage.set(nodeId, { NORTH: [], EAST: [], SOUTH: [], WEST: [] });
    }

    // Step 1: Assign optimal cardinal side for each connection endpoint
    const connectionSides = new Map<string, { srcSide: 'NORTH' | 'EAST' | 'SOUTH' | 'WEST'; tgtSide: 'NORTH' | 'EAST' | 'SOUTH' | 'WEST' }>();

    for (const conn of connections) {
      const srcBox = nodes.get(conn.source);
      const tgtBox = nodes.get(conn.target);

      if (!srcBox || !tgtBox) continue;

      const dx = tgtBox.centerX - srcBox.centerX;
      const dy = tgtBox.centerY - srcBox.centerY;

      let srcSide: 'NORTH' | 'EAST' | 'SOUTH' | 'WEST';
      let tgtSide: 'NORTH' | 'EAST' | 'SOUTH' | 'WEST';

      if (Math.abs(dx) >= Math.abs(dy)) {
        // Predominantly horizontal relationship
        if (dx >= 0) {
          srcSide = 'EAST';
          tgtSide = 'WEST';
        } else {
          srcSide = 'WEST';
          tgtSide = 'EAST';
        }
      } else {
        // Predominantly vertical relationship
        if (dy >= 0) {
          srcSide = 'SOUTH';
          tgtSide = 'NORTH';
        } else {
          srcSide = 'NORTH';
          tgtSide = 'SOUTH';
        }
      }

      sideUsage.get(conn.source)![srcSide].push(conn.id);
      sideUsage.get(conn.target)![tgtSide].push(conn.id);

      connectionSides.set(conn.id, { srcSide, tgtSide });
    }

    // Step 2: Compute evenly spaced pin points for each face
    const results = new Map<string, { sourcePin: PinAllocation; targetPin: PinAllocation }>();

    for (const conn of connections) {
      const sides = connectionSides.get(conn.id);
      if (!sides) continue;

      const srcBox = nodes.get(conn.source)!;
      const tgtBox = nodes.get(conn.target)!;

      const srcSideList = sideUsage.get(conn.source)![sides.srcSide];
      const tgtSideList = sideUsage.get(conn.target)![sides.tgtSide];

      const srcIndex = srcSideList.indexOf(conn.id);
      const tgtIndex = tgtSideList.indexOf(conn.id);

      const sourcePoint = this.computePinCoordinate(srcBox, sides.srcSide, srcIndex, srcSideList.length);
      const targetPoint = this.computePinCoordinate(tgtBox, sides.tgtSide, tgtIndex, tgtSideList.length);

      results.set(conn.id, {
        sourcePin: {
          side: sides.srcSide,
          point: sourcePoint,
          portIndex: srcIndex,
          totalPortsOnSide: srcSideList.length
        },
        targetPin: {
          side: sides.tgtSide,
          point: targetPoint,
          portIndex: tgtIndex,
          totalPortsOnSide: tgtSideList.length
        }
      });
    }

    return results;
  }

  /**
   * Computes an evenly spaced coordinate along a bounding box side.
   */
  public static computePinCoordinate(
    box: AABB,
    side: 'NORTH' | 'EAST' | 'SOUTH' | 'WEST',
    portIndex: number,
    totalPorts: number
  ): Point2D {
    // Fraction along the edge: spacing = 1 / (totalPorts + 1)
    const fraction = totalPorts <= 1 ? 0.5 : (portIndex + 1) / (totalPorts + 1);

    switch (side) {
      case 'NORTH':
        return {
          x: Math.round(box.minX + box.width * fraction),
          y: Math.round(box.minY)
        };
      case 'SOUTH':
        return {
          x: Math.round(box.minX + box.width * fraction),
          y: Math.round(box.maxY)
        };
      case 'EAST':
        return {
          x: Math.round(box.maxX),
          y: Math.round(box.minY + box.height * fraction)
        };
      case 'WEST':
        return {
          x: Math.round(box.minX),
          y: Math.round(box.minY + box.height * fraction)
        };
    }
  }
}
