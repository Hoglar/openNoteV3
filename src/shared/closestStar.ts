// Keep full touch targets, resolving overlaps in screen pixels at the current zoom.
export function closestStar(button: HTMLElement, x: number, y: number) {
  let nearest = button;
  let best = Infinity;
  for (const hit of document.elementsFromPoint(x, y)) {
    if (!(hit instanceof HTMLElement) || !hit.dataset.starId || hit.parentElement !== button.parentElement) continue;
    const rect = hit.getBoundingClientRect();
    const distance = Math.hypot(x - rect.left - rect.width / 2, y - rect.top - rect.height / 2);
    if (distance < best) {
      best = distance;
      nearest = hit;
    }
  }
  return nearest;
}
