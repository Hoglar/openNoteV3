// Work in the same 1000 × 650 reference sky as the placement service.
// Only adjust display coordinates. Limit drift even in crowded constellations.
type Point = { x: number; y: number };
const spacing = 110;
const maxShift = 42;

export function spaceMapPoints<T extends Point>(anchors: T[]): T[] {
  let points = anchors;
  for (let pass = 0; pass < 6; pass++) {
    points = points.map((point, i) => {
      let dx = 0, dy = 0;
      for (const other of points) {
        if (point === other) continue;
        const x = (point.x - other.x) * 10, y = (point.y - other.y) * 6.5;
        const squared = x*x + y*y;
        if (squared >= spacing*spacing || !squared) continue;
        const push = (spacing / Math.sqrt(squared) - 1) * 0.4;
        dx += x * push;
        dy += y * push;
      }
      if (!dx && !dy) return point;
      const anchor = anchors[i];
      dx += (point.x - anchor.x) * 10;
      dy += (point.y - anchor.y) * 6.5;
      const scale = maxShift / Math.max(maxShift, Math.hypot(dx, dy));
      return { ...point,
        x: Math.max(6, Math.min(94, anchor.x + dx * scale / 10)),
        y: Math.max(8, Math.min(92, anchor.y + dy * scale / 6.5)),
      };
    });
  }
  return points;
}
