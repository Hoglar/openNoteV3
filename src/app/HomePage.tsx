import type { PointerEvent } from 'react';

export function HomePage() {
  function updateGlow(event: PointerEvent<HTMLHeadingElement>) {
    const heading = event.currentTarget;
    const bounds = heading.getBoundingClientRect();
    heading.style.setProperty('--glow-x', `${event.clientX - bounds.left}px`);
    heading.style.setProperty('--glow-y', `${event.clientY - bounds.top}px`);
  }

  return (
    <div className="home-page">
      <h1 className="home-title" onPointerEnter={updateGlow} onPointerMove={updateGlow}>
        openNote
      </h1>
      <p className="home-status" lang="en">Under construction</p>
    </div>
  );
}
