import { BookMenu } from './BookMenu';
import { BookTopics } from './BookTopics';
import { appPath } from '../../shared/profile';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useSession } from '../auth/Session';
import { useMutation, useResource, type NoteSummary, type Page } from '../../shared/api';
import { Feedback, Pagination, useUnsaved } from '../../shared/Content';
import { Cover, Progress, PublicNotice, type Detail, type Shelf } from './common';

export function BookDetail() {
  const { id } = useParams();
  const endpoint = '/api/books/' + encodeURIComponent(id!) + '/';
  const resource = useResource<Detail>(endpoint);
  const book = resource.data;
  return <>
    <Link className="back-link" to="/books/explore">← Catalogue</Link>
    <Feedback resource={resource} />
    {book && <BookView key={book.id} book={book} reload={resource.reload} replace={resource.replaceData} />}
  </>;
}

function BookView({ book, reload, replace }: { book: Detail; reload: () => void; replace: (book: Detail) => void }) {
  const { user } = useSession();
  const write = user && !user.needsDisplayName;
  const [page, setPage] = useState(1);
  const [notePage, setNotePage] = useState(1);
  const community = useResource<Page<Shelf>>(`/api/books/${book.id}/community/?page=${page}`);
  const notes = useResource<Page<NoteSummary>>(`/api/notes/?book=${book.id}&page=${notePage}`);
  const pages = book.mine?.page_count ?? book.pages;
  const readers = community.data?.results.map(row =>
    row.owner.id === book.mine?.owner.id ? book.mine : row);
  return <>
    <section className="book-profile">
      <Cover book={book} />
      <div>
        <div className="book-heading"><h2>{book.title}</h2><BookMenu book={book} reload={reload} /></div>
        <p>{book.author}</p>
        <p className="meta">{[pages && pages + ' pages' + (book.mine?.page_count ? ' (my edition)' : ''), book.isbn && 'ISBN ' + book.isbn].filter(Boolean).join(' · ')}</p>
        <p><span className="book-stars">{book.average == null ? 'No ratings yet' : '★ ' + book.average.toFixed(1) + ' / 5'}</span>
          {book.ratings > 0 && ` · ${book.ratings} ${book.ratings === 1 ? 'rating' : 'ratings'}`}</p>
        <p className="muted">{book.reading} reading · {book.finished} finished · {book.notes} {book.notes === 1 ? 'note' : 'notes'}</p>
        {write ? <ShelfControls book={book} reload={reload} updateShelf={mine => replace({ ...book, mine })} /> :
          <Link className="text-link" to="/login">{user ? 'Choose a username' : 'Sign in'} to add this book</Link>}
      </div>
    </section>
    {write && <BookTopics bookId={book.id} />}
    <section className="book-section">
      <div className="toolbar"><h2>Notes</h2>
        {write && <Link className="primary-button" to={'/notes/new?book=' + book.id}>+ Note</Link>}</div>
      <Feedback resource={notes} />
      {notes.data && <>
        {!notes.data.count && <p className="muted">No notes yet.</p>}
        {notes.data.results.map(note => <Link className="book-note" key={note.id} to={'/notes/' + note.id}>
          <strong>{note.title}</strong> · {note.owner.displayName}<small>{note.excerpt}</small></Link>)}
        <Pagination page={notePage} data={notes.data} onPage={setNotePage} />
      </>}
    </section>
    <section className="book-section">
      <h2>Readers &amp; reviews</h2>
      <Feedback resource={community} />
      {community.data && <>
        {!community.data.count && <p className="muted">No readers yet.</p>}
        {readers?.map(row => <article className="book-review" key={row.owner.id}>
          <div className="toolbar">
            <Link className="text-link" to={appPath(row.owner, 'books')}>{row.owner.displayName}</Link>
            {row.rating && <span className="book-stars">{'★'.repeat(row.rating)}</span>}
          </div>
          <Progress row={row} />
          {row.review && <p>{row.review}</p>}
          {row.readings.length > 0 && <details><summary>Reading history ({row.readings.length})</summary>
            {row.readings.map(r => <p className="meta" key={r.id}>{r.started} → {r.finished || (row.status === 'want' ? 'On hold' : 'In progress')} · Page {r.page}</p>)}
          </details>}
        </article>)}
        <Pagination page={page} data={community.data} onPage={setPage} />
      </>}
    </section>
  </>;
}

function ShelfControls({ book, reload, updateShelf }: {
  book: Detail; reload: () => void; updateShelf: (row: Shelf) => void;
}) {
  const row = book.mine;
  const current = row?.readings[0];
  const pages = row?.page_count ?? book.pages;
  const [editing, setEditing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const markSaved = useUnsaved(dirty);
  const { send, run, error, busy } = useMutation();
  function save(payload?: { action?: string; [key: string]: unknown }) {
    void run(async () => {
      const saved = await send<Shelf>('/api/books/' + book.id + '/shelf/', !payload ? 'DELETE' : row ? 'PATCH' : 'POST', payload);
      markSaved();
      if (payload?.action === 'progress') {
        updateShelf(saved);
      } else reload();
    });
  }
  return <div className="book-controls">
    <PublicNotice />
    <fieldset disabled={busy}>
      {!row ? <div className="actions">
        <button className="primary-button" onClick={() => save({ status: 'reading' })}>Start reading</button>
        <button onClick={() => save({ status: 'want' })}>Want to read</button>
        <button onClick={() => save({ status: 'finished' })}>Already read</button>
      </div> : editing ?
        <form className="content-form" onChange={() => setDirty(true)} onSubmit={e => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          save({ action: 'opinion', rating: Number(form.get('rating')) || null, review: form.get('review') });
        }}>
          <label>Rating<select name="rating" defaultValue={row.rating ?? ''}>
            <option value="">No rating</option>
            {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{'★'.repeat(n)}</option>)}
          </select></label>
          <label>Review<textarea maxLength={1500} name="review" rows={4} defaultValue={row.review} /></label>
          <div className="actions"><button className="primary-button">Save review</button>
            <button type="button" onClick={() => { setDirty(false); setEditing(false); }}>Cancel</button></div>
        </form> : <>
          <div className="shelf-actions">
            <select className="reading-status" aria-label={'Reading status for ' + book.title}
              value={row.status} onChange={e => save({
                action: 'status', previous: row.status, status: e.target.value, reading: current?.id ?? null,
              })}>
              <option value="reading">{current?.finished ? 'Read again' : 'Reading'}</option>
              <option value="want">Want to read</option>
              <option value="finished">Finished</option>
            </select>
            <button onClick={() => setEditing(true)}>Rate &amp; review</button>
          </div>
          {row.status === 'want' && current && !current.finished &&
            <p className="meta">Page {current.page} saved. Choose Reading to continue.</p>}
          {row.status === 'reading' && <Progress row={row} />}
          {row.status === 'reading' && current && <form className="actions" onSubmit={e => {
            e.preventDefault();
            save({ action: 'progress', reading: current.id, page: Number(new FormData(e.currentTarget).get('page')) });
          }}>
            <label>Current page<input type="number" name="page" required min="0" max={pages ?? 1000000} defaultValue={current.page} /></label>
            <button>Update progress</button>
          </form>}
          <button className="danger remove-shelf" onClick={() => {
            if (window.confirm('Remove this book, your reading history, review and rating from your shelf? Notes will be kept.')) save();
          }}>Remove from shelf</button>
        </>}
      {error && <p className="error-box" role="alert">{error}</p>}
    </fieldset>
  </div>;
}
