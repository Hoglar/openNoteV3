import { useLayoutEffect, useRef } from 'react';

type Point = { x: number; y: number; bookId?: string; star: { id: string; title: string } };

// Place labels around the fixed points, keeping the dots and earlier labels clear.
export function MapNames({ entries, active }: { entries: Point[]; active: string | null }) {
  const layer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = layer.current!;
    function arrange() {
      const { clientWidth: width, clientHeight: height } = root;
      const points = entries.map(p => ({ x: p.x * width / 100, y: p.y * height / 100 }));
      const occupied = points.map(({ x, y }) => ({ left: x - 11, right: x + 11, top: y - 11, bottom: y + 11 }));
      const labels = Array.from(root.querySelectorAll('span'));
      const widths = labels.map(label => label.scrollWidth + 1);
      points.forEach(({ x, y }, i) => {
        const label = labels[i];
        label.style.visibility = 'hidden';
        for (const limit of [Math.min(240, width / 2), 88, 54]) {
          const w = Math.min(widths[i], limit);
          const center = x - w / 2;
          const options = [
            [center, y + 14], [center, y - 32], [x + 15, y - 9], [x - w - 15, y - 9],
            [x - w + 8, y + 14], [x - w + 8, y - 32], [x - 8, y + 14], [x - 8, y - 32],
          ];
          for (const [start, top] of options) {
            const left = Math.max(4, Math.min(width - w - 4, start));
            const right = left + w, bottom = top + 18;
            if (top < 0 || bottom > height) continue;
            if (occupied.some(r => left < r.right && right > r.left && top < r.bottom && bottom > r.top)) continue;
            occupied.push({ left: left - 5, right: right + 5, top: top - 2, bottom: bottom + 2 });
            Object.assign(label.style, { left: left + 'px', top: top + 'px', maxWidth: w + 'px', visibility: 'visible' });
            return;
          }
        }
      });
    }
    const observer = new ResizeObserver(arrange);
    observer.observe(root);
    return () => observer.disconnect();
  }, [entries]);

  return <div ref={layer} className="map-names" aria-hidden="true">
    {entries.map(({ star, bookId }) => <span key={star.id} className={bookId ? 'book-name' : undefined}
      style={{ opacity: active === star.id ? 0 : 1 }}>{star.title}</span>)}
  </div>;
}
