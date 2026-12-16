import { useEffect, useRef, type PointerEvent, type MouseEvent } from 'react';

type Props = {
  title: string;
  priority: number;
  count: number;
  disabled: boolean;
  onMove: (priority: number) => void;
  onEdit: () => void;
};

export function useRowDrag() {
  const stop = useRef<(() => void) | null>(null);
  const dragged = useRef(false);
  useEffect(() => () => stop.current?.(), []);

  function start(event: PointerEvent<HTMLLIElement>, onDrop: (index: number) => void) {
    if (!event.isPrimary || event.button !== 0) return;
    dragged.current = false;
    const handle = (event.target as Element).closest<HTMLElement>('input, button, label, li')!;
    if (!handle.closest('.todo-priority') &&
        (event.pointerType !== 'mouse' || handle.closest('input, button, form'))) return;
    const row = event.currentTarget;
    const rows = Array.from(row.parentElement!.children);
    const source = rows.indexOf(row);
    const workspace = handle.closest('main')!;
    const { pointerId, clientY: startY } = event;
    let y = startY;
    let target = source;
    let frame = 0;
    const startScroll = workspace.scrollTop;
    const bottoms = rows.map(item => item.getBoundingClientRect().bottom);
    const topLimit = rows[0].getBoundingClientRect().top - row.getBoundingClientRect().top;
    const bottomLimit = bottoms[bottoms.length - 1] - bottoms[source];
    handle.setPointerCapture(pointerId);

    // Keep row positions fixed during the drag so long, wrapped titles have stable drop targets.
    function preview() {
      const { top, bottom } = workspace.getBoundingClientRect();
      const edge = 48;
      if (y < top + edge) workspace.scrollBy(0, -10);
      else if (y > bottom - edge) workspace.scrollBy(0, 10);
      const pointer = y + workspace.scrollTop - startScroll;
      const delta = Math.max(topLimit, Math.min(bottomLimit, pointer - startY));
      row.style.transform = `translateY(${delta}px)`;
      const index = bottoms.findIndex(bottom => pointer < bottom);
      const next = index === -1 ? rows.length - 1 : index;
      if (target !== next) {
        rows[target].removeAttribute('data-drop');
        target = next;
        if (source !== target) rows[target].setAttribute('data-drop', target < source ? 'above' : 'below');
      }
    }

    function tick() {
      preview();
      frame = requestAnimationFrame(tick);
    }

    function move(e: globalThis.PointerEvent) {
      if (e.pointerId !== pointerId) return;
      y = e.clientY;
      if (!dragged.current && Math.abs(y - startY) >= 5) {
        dragged.current = true;
        row.classList.add('todo-dragging');
        tick();
      }
    }

    function cancel() {
      cancelAnimationFrame(frame);
      rows[target].removeAttribute('data-drop');
      row.classList.remove('todo-dragging');
      row.style.removeProperty('transform');
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', drop);
      handle.removeEventListener('lostpointercapture', cancel);
      window.removeEventListener('keydown', escape);
      window.removeEventListener('blur', cancel);
      if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
      stop.current = null;
    }

    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') cancel();
    }

    function drop(e: globalThis.PointerEvent) {
      if (e.pointerId !== pointerId) return;
      if (dragged.current) {
        y = e.clientY;
        preview();
      }
      cancel();
      if (source !== target) onDrop(target);
    }

    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', drop);
    handle.addEventListener('lostpointercapture', cancel);
    window.addEventListener('keydown', escape);
    window.addEventListener('blur', cancel);
    stop.current = cancel;
  }

  function suppressDragClick(event: MouseEvent<HTMLLIElement>) {
    if (event.detail && dragged.current) {
      event.preventDefault();
      event.stopPropagation();
      dragged.current = false;
    }
  }

  return { start, suppressDragClick };
}

export function PriorityHandle({ title, priority, count, disabled, onMove, onEdit }: Props) {
  return <button type="button" className="todo-priority" disabled={disabled}
    aria-label={`Priority ${priority} for ${title}`} aria-describedby="todo-priority-tip"
    title="Drag to reorder, click to set priority, or use the arrow keys"
    onClick={onEdit}
    onKeyDown={event => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      const next = priority + (event.key === 'ArrowUp' ? -1 : 1);
      if (next >= 1 && next <= count) onMove(next);
    }}>
    <svg viewBox="0 0 8 16" aria-hidden="true">
      <path d="M2 3h.1M6 3h.1M2 8h.1M6 8h.1M2 13h.1M6 13h.1" />
    </svg>
    {priority}
  </button>;
}
