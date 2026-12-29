import { useEffect, useState } from 'react';

// Keep typing synchronous. Only delay expensive work that consumes the text.
export function useSettledText(text: string, delay = 180) {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    if (text === settled) return;
    const timer = setTimeout(() => setSettled(text), delay);
    return () => clearTimeout(timer);
  }, [text, settled, delay]);
  return settled;
}
