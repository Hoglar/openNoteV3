import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { BookPicker } from '../../shared/BookPicker';
import { useMutation, type BookPoint, type Sky } from '../../shared/api';

export function BookLinks({ topic, sky, replace }: {
  topic: string; sky: Sky; replace: (sky: Sky) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const mutation = useMutation();
  const linked = sky.books?.filter(book => book.topics.includes(topic)) ?? [];

  function change(book: string, method: 'POST' | 'DELETE') {
    void mutation.run(async () => {
      const books = await mutation.send<BookPoint[]>(`/api/map/${topic}/books/${book}/`, method);
      replace({ ...sky, books });
      dialog.current?.close();
    });
  }

  return <>
    <button onClick={() => { setOpen(true); dialog.current?.showModal(); }}>
      {linked.length ? `Linked books (${linked.length})` : '+ Link book'}
    </button>
    <dialog ref={dialog} className="connect-dialog" aria-label="Link book"
      onClose={() => setOpen(false)} onCancel={e => { if (mutation.busy) e.preventDefault(); }}>
      <div className="section-heading"><h2>Link book</h2>
        <button disabled={mutation.busy} onClick={() => dialog.current?.close()}>Close</button>
      </div>
      <p className="meta">Choose a book from the catalogue to link it on your public map.</p>
      {mutation.error && <p role="alert">{mutation.error}</p>}
      <fieldset disabled={mutation.busy} className="book-links">
        {linked.map(book => <div key={book.id}>
          <Link to={`/books/${book.id}`}>{book.title}</Link>
          <button onClick={() => change(book.id, 'DELETE')}>Unlink</button>
        </div>)}
        {open && <BookPicker select={book => change(book.id, 'POST')} />}
      </fieldset>
    </dialog>
  </>;
}
