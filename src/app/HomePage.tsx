import type { PointerEvent } from 'react';
import { GuideArrow } from './GuideArrow';
import IntroGuide from './IntroGuide';

export default function HomePage() {
  function updateGlow(event: PointerEvent<HTMLHeadingElement>) {
    const heading = event.currentTarget;
    const bounds = heading.getBoundingClientRect();
    heading.style.setProperty('--glow-x', `${event.clientX - bounds.left}px`);
    heading.style.setProperty('--glow-y', `${event.clientY - bounds.top}px`);
  }

  return (
    <>
      <div className="home-page" id="intro-home" tabIndex={-1}>
        <h1 className="home-title" onPointerEnter={updateGlow} onPointerMove={updateGlow}>
          openNote
        </h1>
        <GuideArrow first to="notes" label="Explore openNote" />
      </div>
      <IntroGuide />
    </>
  );
}
