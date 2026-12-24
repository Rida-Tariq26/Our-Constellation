import type { ConstellationShape, MemoryItem, Point2D, PresetShapeName } from '../config/constellation.config';

/**
 * Preset constellation layouts in normalized 0–1000 square space.
 * Coordinates are deliberately generous around the edges and spaced far enough
 * apart that adjacent stars remain >= 56 px apart even on a 360 px mobile screen.
 */
const PRESET_SHAPES: Record<PresetShapeName, Point2D[]> = {
  // Balanced, romantic 10-star heart sweeping clockwise from the lower dip
  // up the left lobe, into the center cleft, down the right lobe, back to tip.
  heart: [
    { x: 500, y: 840 }, // 0: bottom point
    { x: 315, y: 695 }, // 1: lower-left sweep
    { x: 165, y: 525 }, // 2: mid-left flank
    { x: 135, y: 325 }, // 3: outer-left curve
    { x: 265, y: 175 }, // 4: upper-left crown
    { x: 420, y: 215 }, // 5: left inner shoulder
    { x: 500, y: 335 }, // 6: heart cleft
    { x: 645, y: 175 }, // 7: upper-right crown
    { x: 845, y: 310 }, // 8: outer-right curve
    { x: 755, y: 605 }, // 9: lower-right sweep
  ],

  // Graceful figure-eight / infinity loop (10 well-spaced points)
  infinity: [
    { x: 500, y: 500 },
    { x: 355, y: 330 },
    { x: 175, y: 345 },
    { x: 130, y: 510 },
    { x: 210, y: 675 },
    { x: 385, y: 660 },
    { x: 620, y: 340 },
    { x: 805, y: 335 },
    { x: 870, y: 505 },
    { x: 725, y: 670 },
  ],

  // Classic ladle / dipper arc (8+ points)
  dipper: [
    { x: 120, y: 370 },
    { x: 270, y: 300 },
    { x: 410, y: 355 },
    { x: 535, y: 440 },
    { x: 560, y: 650 },
    { x: 770, y: 680 },
    { x: 840, y: 470 },
    { x: 685, y: 405 },
  ],

  // Delicate tilted crown / Corona Borealis inspired arc
  crown: [
    { x: 125, y: 620 },
    { x: 205, y: 390 },
    { x: 345, y: 520 },
    { x: 500, y: 265 },
    { x: 655, y: 520 },
    { x: 795, y: 390 },
    { x: 875, y: 620 },
    { x: 500, y: 710 },
  ],
};

/**
 * Sample N evenly distributed points along a closed or open polyline so any
 * preset works cleanly whether a sender configures 8, 9, 10, 11, or 12 memories.
 */
function resamplePolyline(points: Point2D[], count: number, closeLoop: boolean): Point2D[] {
  if (count <= 0) return [];
  if (points.length === 0) return [];
  if (count === points.length) return points.map((p) => ({ ...p }));

  const vertices = closeLoop ? [...points, points[0]] : points;
  const lengths: number[] = [0];
  let total = 0;

  for (let i = 1; i < vertices.length; i += 1) {
    const dx = vertices[i].x - vertices[i - 1].x;
    const dy = vertices[i].y - vertices[i - 1].y;
    total += Math.hypot(dx, dy);
    lengths.push(total);
  }

  if (total === 0) return Array.from({ length: count }, () => ({ ...points[0] }));

  const result: Point2D[] = [];
  const divisor = closeLoop ? count : Math.max(1, count - 1);

  for (let k = 0; k < count; k += 1) {
    const dist = (k / divisor) * total;
    let seg = 1;
    while (seg < lengths.length - 1 && lengths[seg] < dist) seg += 1;
    const prevLen = lengths[seg - 1];
    const segLen = lengths[seg] - prevLen || 1;
    const t = Math.max(0, Math.min(1, (dist - prevLen) / segLen));
    const a = vertices[seg - 1];
    const b = vertices[seg];
    result.push({
      x: Math.round(a.x + (b.x - a.x) * t),
      y: Math.round(a.y + (b.y - a.y) * t),
    });
  }

  return result;
}

export function resolveCustomStarPoints(
  shape: ConstellationShape,
  memories: MemoryItem[]
): { points: Point2D[]; closeLoop: boolean } {
  const closeLoop = shape.closeLoop ?? false;

  const basePoints =
    shape.preset === 'custom'
      ? shape.points.length === memories.length
        ? shape.points
        : resamplePolyline(shape.points, memories.length, closeLoop)
      : resamplePolyline(PRESET_SHAPES[shape.preset], memories.length, closeLoop);

  const points = memories.map((memory, index) => {
    if (memory.position) return { ...memory.position };
    return basePoints[index] ?? { x: 500, y: 500 };
  });

  return { points, closeLoop };
}
