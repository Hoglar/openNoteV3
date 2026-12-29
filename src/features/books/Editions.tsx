import { useEffect, useRef, useState } from 'react';
import { useMutation, type Book } from '../../shared/api';
import { CoverImage } from './CoverImage';

export type Draft = Omit<Book, 'id'> & { work?: string; coverToken?: string | null };
type Edition = Omit<Draft, 'author'> & { year: string; languages: string[]; publisher: string };
type Batch = { results: Edition[]; more: boolean };

const names = new Intl.DisplayNames('en', { type: 'language' });
function language(code: string) {
  return /^[a-z]{2,3}$/.test(code) ? names.of(code) : code;
}

export function Thumbnail({ book }: { book: Draft }) {
  return <span className="edition-thumbnail" aria-hidden="true">
    {book.title.slice(0, 1)}
    <CoverImage size="S" key={book.cover_id || book.isbn} book={book} />
  </span>;
}

export function Editions({ work, choose, back }: {
  work: Draft; choose: (draft: Draft) => void; back: () => void;
}) {
  const lookup = useMutation();
  const [batch, setBatch] = useState<Batch>();
  const [page, setPage] = useState(1);
  function load(next: number) {
    void lookup.run(async () => {
      const data = await lookup.send<Batch>('/api/books/editions/', 'POST', { work: work.work, page: next });
      setBatch(data);
      setPage(next);
    });
  }
  const initialLoad = useRef(load);
  useEffect(() => {
    const timer = setTimeout(() => initialLoad.current(1), 0);
    return () => clearTimeout(timer);
  }, []);
  return <section className="edition-picker">
    <button onClick={back}>← Search results</button>
    <h2>{work.title}</h2>
    <p className="meta">{work.author}</p>
    <div className="actions">
      {!batch && lookup.error && <button disabled={lookup.busy} onClick={() => load(1)}>Retry</button>}
      <button onClick={() => choose(work)}>Continue without an edition</button>
    </div>
    {lookup.busy && <p role="status">Loading editions…</p>}
    {lookup.error && <p role="alert">{lookup.error}</p>}
    {batch && <>
      <div className="actions">
        <button disabled={page === 1 || lookup.busy} onClick={() => load(page - 1)}>Previous</button>
        <span aria-live="polite">Page {page}</span>
        <button disabled={!batch.more || lookup.busy} onClick={() => load(page + 1)}>Next</button>
      </div>
      {!batch.results.length && <p>No editions found.</p>}
      <div className="edition-list">{batch.results.map((edition, i) =>
        <button key={i} disabled={lookup.busy} onClick={() => choose({ ...edition, author: work.author })}>
          <Thumbnail book={{ ...edition, author: work.author }} />
          <span><strong>{edition.title}</strong>
            <small>{[edition.year, edition.languages.map(language).join(', '), edition.publisher].filter(Boolean).join(' · ')}</small>
            <small>{edition.isbn ? 'ISBN ' + edition.isbn : 'No ISBN'}{edition.pages && ' · ' + edition.pages + ' pages'}</small>
          </span>
        </button>)}</div>
    </>}
  </section>;
}
