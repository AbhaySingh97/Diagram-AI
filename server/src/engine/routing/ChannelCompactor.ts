import { Point2D } from '../spatial/AABB';

export interface OrthogonalSegment {
  id: string;
  wireId: string;
  p1: Point2D;
  p2: Point2D;
  orientation: 'H' | 'V';
  coordinate: number; // Y if H, X if V
  min: number;
  max: number;
}

/**
 * Enterprise Orthogonal Channel Compactor & Bus Separation Engine
 * Detects overlapping parallel wire segments along shared channels and shifts them
 * into distinct lanes to prevent wire overlap and improve diagram readability.
 */
export class ChannelCompactor {
  /**
   * Compacts and nudges multiple orthogonal paths to eliminate wire overlapping along channels.
   */
  public static separateWires(
    wirePaths: Map<string, Point2D[]>,
    trackSpacing = 12
  ): Map<string, Point2D[]> {
    const horizontalSegments: OrthogonalSegment[] = [];
    const verticalSegments: OrthogonalSegment[] = [];

    // 1. Break wire paths into horizontal and vertical segments
    let segId = 0;
    for (const [wireId, path] of wirePaths) {
      for (let i = 0; i < path.length - 1; i++) {
        const p1 = path[i];
        const p2 = path[i + 1];

        const isHorizontal = Math.abs(p1.y - p2.y) < 1e-4;
        const isVertical = Math.abs(p1.x - p2.x) < 1e-4;

        if (isHorizontal) {
          horizontalSegments.push({
            id: `seg_${segId++}`,
            wireId,
            p1,
            p2,
            orientation: 'H',
            coordinate: p1.y,
            min: Math.min(p1.x, p2.x),
            max: Math.max(p1.x, p2.x)
          });
        } else if (isVertical) {
          verticalSegments.push({
            id: `seg_${segId++}`,
            wireId,
            p1,
            p2,
            orientation: 'V',
            coordinate: p1.x,
            min: Math.min(p1.y, p2.y),
            max: Math.max(p1.y, p2.y)
          });
        }
      }
    }

    // 2. Group collinear overlapping horizontal segments
    const hAdjustments = this.computeChannelSeparation(horizontalSegments, trackSpacing);
    const vAdjustments = this.computeChannelSeparation(verticalSegments, trackSpacing);

    // 3. Reconstruct paths with adjusted segment offsets
    const adjustedPaths = new Map<string, Point2D[]>();

    for (const [wireId, path] of wirePaths) {
      const newPath: Point2D[] = path.map(p => ({ ...p }));

      // Adjust internal intermediate points (preserve fixed start and end points)
      for (let i = 1; i < newPath.length - 1; i++) {
        const hOffset = hAdjustments.get(wireId) || 0;
        const vOffset = vAdjustments.get(wireId) || 0;

        newPath[i].y += hOffset;
        newPath[i].x += vOffset;
      }

      adjustedPaths.set(wireId, newPath);
    }

    return adjustedPaths;
  }

  private static computeChannelSeparation(
    segments: OrthogonalSegment[],
    spacing: number
  ): Map<string, number> {
    const adjustments = new Map<string, number>();
    const tolerance = 4.0; // Coinciding threshold

    // Group segments by approximately equal coordinate
    const groups: OrthogonalSegment[][] = [];

    for (const seg of segments) {
      let placed = false;
      for (const group of groups) {
        if (Math.abs(group[0].coordinate - seg.coordinate) <= tolerance) {
          // Check if it overlaps along the longitudinal axis
          const overlaps = group.some(other => !(seg.max <= other.min || seg.min >= other.max));
          if (overlaps) {
            group.push(seg);
            placed = true;
            break;
          }
        }
      }
      if (!placed) {
        groups.push([seg]);
      }
    }

    // For groups with multiple collinear segments, assign distinct lane offsets
    for (const group of groups) {
      if (group.length > 1) {
        const count = group.length;
        group.forEach((seg, idx) => {
          const lane = idx - (count - 1) / 2;
          const offset = Math.round(lane * spacing);
          adjustments.set(seg.wireId, offset);
        });
      }
    }

    return adjustments;
  }
}
