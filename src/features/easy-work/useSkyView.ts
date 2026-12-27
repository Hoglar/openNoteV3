import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';

type Point = { x: number; y: number };

export function useSkyView() {
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<Point | null>(null);
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0, offsetX: 0, offsetY: 0 });

  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    el.scrollLeft = view.x * el.clientWidth * view.zoom - view.offsetX;
    el.scrollTop = view.y * el.clientHeight * view.zoom - view.offsetY;
  }, [view]);

  const center = useCallback((point: Point) => {
    const el = viewport.current;
    if (!el) return;
    setView(previous => ({
      zoom: Math.max(previous.zoom, 2), x: point.x / 100, y: point.y / 100,
      offsetX: el.clientWidth / 2, offsetY: el.clientHeight / 2,
    }));
  }, []);

  const zoomBy = useCallback((factor: number, pointer?: Point) => {
    const el = viewport.current;
    if (!el) return;
    const offsetX = pointer?.x ?? el.clientWidth / 2;
    const offsetY = pointer?.y ?? el.clientHeight / 2;
    const x = (el.scrollLeft + offsetX) / (el.clientWidth * view.zoom);
    const y = (el.scrollTop + offsetY) / (el.clientHeight * view.zoom);
    setView({ zoom: Math.min(5, Math.max(1, view.zoom * factor)), x, y, offsetX, offsetY });
  }, [view.zoom]);

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    function wheel(event: WheelEvent) {
      if (!el || !event.deltaY || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.deltaY > 0 && view.zoom === 1) return;
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomBy(event.deltaY > 0 ? 0.8 : 1.25, { x: event.clientX - rect.left, y: event.clientY - rect.top });
    }
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [view.zoom, zoomBy]);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || event.button !== 0 || view.zoom === 1 ||
        (event.target as Element).closest('button, .star-popup')) return;
    const el = event.currentTarget;
    el.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX + el.scrollLeft, y: event.clientY + el.scrollTop };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    event.currentTarget.scrollLeft = drag.current.x - event.clientX;
    event.currentTarget.scrollTop = drag.current.y - event.clientY;
  }

  return {
    zoom: view.zoom, zoomBy, center,
    reset: () => setView({ zoom: 1, x: 0, y: 0, offsetX: 0, offsetY: 0 }),
    handlers: { ref: viewport, onPointerDown, onPointerMove, onLostPointerCapture: () => { drag.current = null; } },
  };
}
