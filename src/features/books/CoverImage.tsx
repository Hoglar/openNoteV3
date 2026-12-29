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

export function CoverImage({ book }: { book: CoverSource }) {
  const slot = useRef<HTMLDivElement>(null);
  const isbnPath = book.isbn ? 'isbn/' + book.isbn : '';
  const [source, setSource] = useState(book.cover_id && Number.isSafeInteger(book.cover_id) && book.cover_id > 0
    ? 'id/' + book.cover_id : isbnPath);
  useEffect(() => {
    const id = book.id;
    if (!id || book.cover_id || book.isbn || !slot.current) return;
    const controller = new AbortController();
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      queue = queue.then(async () => {
        const path = await findCover(id, controller.signal);
        if (path && !controller.signal.aborted) setSource(path);
      }).catch(() => { /* Keep the local cover on cancellation or network errors. */ });
    }, { rootMargin: '150px' });
    observer.observe(slot.current);
    return () => { observer.disconnect(); controller.abort(); };
  }, [book.id, book.isbn, book.cover_id]);

  return <div className="book-image" ref={slot}>
    {source && <img alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" crossOrigin="anonymous"
      src={`https://covers.openlibrary.org/b/${source}-M.jpg?default=false`}
      onLoad={({ currentTarget: image }) => {
        if (image.naturalWidth > 1 && image.naturalHeight > 1) image.classList.add('loaded');
      }} onError={() => setSource(source === isbnPath ? '' : isbnPath)} />}
  </div>;
}
