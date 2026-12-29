import { useEffect, useRef, useState } from 'react';
import type { Book } from '../../shared/api';

// Resolve visible titles in order. Cached results can return immediately.
let queue = Promise.resolve();
async function findCover(id: string, signal: AbortSignal) {
  for (let attempt = 0; attempt < 3 && !signal.aborted; attempt++) {
    const response = await fetch('/api/books/' + encodeURIComponent(id) + '/cover/', { signal });
    if (response.status === 429) {
      await new Promise(resolve => setTimeout(resolve, 1100));
      continue;
    }
    if (!response.ok) return;
    const { coverId } = await response.json();
    if (Number.isSafeInteger(coverId) && coverId > 0) return 'id/' + coverId;
    return;
  }
}

type CoverSource = Pick<Book, 'isbn' | 'cover_id'> & { id?: string };

export function CoverImage({ book, size = 'M' }: { book: CoverSource; size?: 'S' | 'M' }) {
  const slot = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const isbnPath = book.isbn ? 'isbn/' + book.isbn : '';
  const [source, setSource] = useState(book.cover_id && Number.isSafeInteger(book.cover_id) && book.cover_id > 0
    ? 'id/' + book.cover_id : isbnPath);
  useEffect(() => {
    if (!slot.current) return;
    const controller = new AbortController();
    let queued = false;
    let inView = false;
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (!inView) return;
      setVisible(true);
      const id = book.id;
      if (!id || book.cover_id || book.isbn) {
        observer.disconnect();
        return;
      }
      if (queued) return;
      queued = true;
      // Keep metadata requests paced without making visible books wait for scrolled-away ones.
      queue = queue.then(async () => {
        queued = false;
        if (!inView || controller.signal.aborted) return;
        observer.disconnect();
        const path = await findCover(id, controller.signal);
        if (path && !controller.signal.aborted) setSource(path);
      }).catch(() => { /* Keep the local cover on cancellation or network errors. */ });
    });
    observer.observe(slot.current);
    return () => { observer.disconnect(); controller.abort(); };
  }, [book.id, book.isbn, book.cover_id]);

  return <div className="book-image" ref={slot}>
    {visible && source && <img alt="" fetchPriority="high" decoding="async" referrerPolicy="no-referrer" crossOrigin="anonymous"
      src={`https://covers.openlibrary.org/b/${source}-${size}.jpg?default=false`}
      onLoad={({ currentTarget: image }) => {
        if (image.naturalWidth > 1 && image.naturalHeight > 1) image.classList.add('loaded');
      }} onError={() => setSource(source === isbnPath ? '' : isbnPath)} />}
  </div>;
}
