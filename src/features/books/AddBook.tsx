import { useSettledText } from '../../shared/useSettledText';
import { useEditorSave } from '../../shared/useEditorSave';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useResource, type Book, type Page } from '../../shared/api';
import { Feedback, Pagination } from '../../shared/Content';
import { PublicNotice, statuses, type Shelf } from './common';

import { Editions, Thumbnail, type Draft } from './Editions';

export function AddBook() {
  const [query, setQuery] = useState('');
  const search = useSettledText(query.trim());
  const [work, setWork] = useState<Draft>();
  const [draft, setDraft] = useState<Draft>();
  const [page, setPage] = useState(1);
  const [hits, setHits] = useState<Draft[]>();
  const lookup = useMutation();
  const results = useResource<Page<Book>>(search && search === query.trim() && !draft ?
    `/api/books/?q=${encodeURIComponent(search)}&page=${page}` : null);
  function external(source: string) {
    setHits(undefined);
    void lookup.run(async () => {
      setHits(await lookup.send<Draft[]>('/api/books/lookup/', 'POST', { source, query: query.trim() }));
    });
  }
  if (work) return <>
    <div hidden={!!draft}><Editions work={work} choose={setDraft} back={() => setWork(undefined)} /></div>
    {draft && <BookForm draft={draft} cancel={() => setDraft(undefined)} />}
  </>;
  if (draft) return <BookForm draft={draft} cancel={() => setDraft(undefined)} />;
  return <>
    <div className="toolbar"><h2>Add a book</h2>
      <button disabled={lookup.busy} onClick={() => setDraft({ title: '', author: '', isbn: '', pages: null })}>Add manually</button></div>
    <label>Search the shared catalogue
      <input type="search" placeholder="Title, author or ISBN" maxLength={160} value={query} readOnly={lookup.busy}
        onChange={e => { setPage(1); setHits(undefined); setQuery(e.target.value); }} /></label>
    {query.trim() && <Feedback resource={results} />}
    {results.data && <>
      <div className="library-list">{results.data.results.map(book =>
        <Link key={book.id} className="library-item" to={'/books/' + book.id}>
          <span>{book.title} · {book.author}<small>{book.isbn}</small></span> →</Link>)}</div>
      {!results.data.count && <p>No matching books in openNote.</p>}
      <Pagination page={page} onPage={setPage} data={results.data} />
    </>}
    {search === query.trim() && search.length >= 2 && !results.loading && <>
      <p className="muted">Missing a book? Send your search text to one of these catalogues.</p>
      <div className="actions">
        <button disabled={lookup.busy} onClick={() => external('openlibrary')}>Open Library</button>
        <button disabled={lookup.busy} onClick={() => external('biblioteksentralen')}>Biblioteksentralen</button>
      </div>
      {lookup.busy && <p role="status">Searching…</p>}
      {lookup.error && <p role="alert">{lookup.error}</p>}
      {hits && !hits.length && <p>No matches. Try adding the book manually.</p>}
      <div className="edition-list">{hits?.map((hit, i) => <button key={i}
        onClick={() => hit.work ? setWork(hit) : setDraft(hit)}>
        <Thumbnail book={hit} />
        <span><strong>{hit.title}</strong><small>{hit.author}</small>
          {hit.isbn && <small>ISBN {hit.isbn}</small>}
          <span className="edition-link">{hit.work ? 'Choose edition' : 'Review'} →</span>
        </span></button>)}</div>
    </>}
  </>;
}

function BookForm({ draft, cancel }: { draft: Draft; cancel: () => void }) {
  const navigate = useNavigate();
  const [dirty, setDirty] = useState(false);
  const { save, busy, error } = useEditorSave(dirty);
  return <form className="content-form book-form" inert={busy} aria-busy={busy} onChange={() => setDirty(true)} onSubmit={event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    save(event.currentTarget, send => send<Shelf>('/api/books/', 'POST', {
      ...data, coverToken: draft.coverToken ?? undefined, pages: Number(data.pages) || null,
    }), row => navigate('/books/' + row.book.id));
  }}>
    <div className="actions">
      {(draft.cover_id || draft.isbn) && <Thumbnail book={draft} />}
      <h2>Book details</h2>
    </div>
    <label>Title<input name="title" defaultValue={draft.title} required maxLength={240} /></label>
    <label>Author<input name="author" defaultValue={draft.author} required maxLength={160} /></label>
    <label>Pages (optional)<input name="pages" type="number" min="1" max="1000000" defaultValue={draft.pages ?? ''} /></label>
    {draft.pages && !draft.isbn && <p className="muted">Suggested page count. Check your edition or search by ISBN.</p>}
    <label>ISBN (optional)<input name="isbn" defaultValue={draft.isbn} maxLength={32} /></label>
    <label>Reading status<select name="status">{Object.entries(statuses).map(([value, title]) =>
      <option key={value} value={value}>{title}</option>)}</select></label>
    <p className="muted">Check the details carefully. This edition becomes part of the shared catalogue.</p>
    <PublicNotice />
    {error && <p role="alert">{error}</p>}
    <div className="actions"><button className="primary-button" disabled={busy}>Add to my library</button>
      <button type="button" disabled={busy} onClick={() => {
        if (!dirty || window.confirm('Discard your changes?')) cancel();
      }}>Cancel</button></div>
  </form>;
}
