// Move focus with the reading position without adding chapters to browser history.
export function GuideArrow({ to, label, first = false }: { to: string; label: string; first?: boolean }) {
  return <button className="intro-down" aria-label={first ? label : 'Next · ' + label} onClick={() => {
    const section = document.getElementById('intro-' + to);
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }}>
    {label}
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor">
      <path d="m5 9 7 7 7-7" />
    </svg>
  </button>;
}
