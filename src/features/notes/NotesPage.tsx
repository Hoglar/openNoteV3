import { Markdown, MarkdownEditor } from '../../shared/Markdown';
import { ReportMenu } from '../moderation/ReportMenu';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { useSession } from '../auth/Session';
import { api, dateLabel, useMutation, useResource } from '../../shared/api';
import { PublicProfile, ProfileNav, ShareLink } from '../../shared/PublicProfile';
import { appPath, profilePath } from '../../shared/profile';
import { BookPicker } from "./BookPicker";
import type { Author, Book, Comment, Note, NoteSummary, Page, StarSummary } from '../../shared/api';
import { CopyMarkdown, Feedback, Pagination, useUnsaved, WriteGate } from '../../shared/Content';
import exampleNote from './example-note.md?raw';
import { StarPicker } from '../easy-work/StarPicker';

export function NotesPage() {
  return <section className="content-page feature-page notes-page"><Routes>
    <Route index element={<NoteList />} />
    {import.meta.env.DEV && <Route path="example" element={<>
      <Link className="back-link" to="/notes">← Back to notes</Link>
      <Header title="Why does a shadow change length?" />
      <article className="reading-content"><Markdown lineBreaks text={exampleNote} /></article>
    </>} />}
    <Route path="new" element={<><Header title="New note" /><WriteGate><NoteEditor /></WriteGate></>} />
    <Route path=":id/edit" element={<EditNote />} />
    <Route path=":id" element={<PublicProfile detail={<NoteDetail />}>{author => <NoteList author={author} />}</PublicProfile>} />
    <Route path="u/:profileId" element={<PublicProfile>{author => <NoteList author={author} />}</PublicProfile>} />
    <Route path="*" element={<p>Page not found. <Link to="/notes">Back to notes</Link></p>} />
  </Routes></section>;
}

function Header({ title }: { title: string }) {
  return <header className="page-heading"><h1>{title}</h1></header>;
}

function NoteList({ author }: { author?: Author }) {
  const { search } = useLocation();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const query = new URLSearchParams(params);
  query.delete('owner');
  query.delete('profile');
  const detailParams = new URLSearchParams(query);
  if (author) {
    query.set('owner', author.id);
    detailParams.set('profile', '1');
  }
  const resource = useResource<Page<NoteSummary>>(`/api/notes/?${query}`);
  return <>{author ? <>
    <header className="page-heading toolbar"><h1>{author.displayName}’s notes</h1><ShareLink /></header>
    <ProfileNav author={author} current="notes" />
    <Link className="text-link all-notes" to="/notes">All notes</Link>
  </> : <header className="page-heading toolbar">
      <h1>Notes</h1>
      <Link className="primary-button" to={{ pathname: "new", search }}>New note</Link>
    </header>}
    <form key={params.toString()} className="filter-bar" onSubmit={event => {
      event.preventDefault(); const form = new FormData(event.currentTarget); const next = new URLSearchParams();
      if (form.get('q')) next.set('q', String(form.get('q')));
      for (const tag of String(form.get('tags') || '').split(',').map(t => t.trim()).filter(Boolean)) next.append('tag', tag);
      if (form.get('sort') === 'views') next.set('sort', 'views');
      if (params.get('star')) next.set('star', params.get('star')!);
      setParams(next);
    }}><label>Search notes<input name="q" defaultValue={params.get('q') || ''} placeholder="Title or text" /></label>
      <label>Topics<input name="tags" defaultValue={params.getAll('tag').join(', ')} placeholder="math, integration" /></label>
      <label>Sort by<select name="sort" defaultValue={params.get('sort') || 'latest'}>
        <option value="latest">{author ? 'Pinned, then latest' : 'Latest'}</option>
        <option value="views">Most viewed</option>
      </select></label>
      <button type="submit">Search</button>
      {params.size > 0 && <button type="button" onClick={() => setParams({})}>Clear</button>}
    </form>
    {params.get('star') && <p className="callout">Showing notes linked to <Link to={`/easy-work/stars/${params.get('star')}`}>this star</Link>.</p>}
    <Feedback resource={resource} />
    {resource.data && <><NoteBoard notes={resource.data.results} search={detailParams.toString()} onTopic={tag => {
      const next = new URLSearchParams(params);
      next.delete('page');
      next.set('tag', tag);
      setParams(next);
    }} />{!resource.data.count && <div className="empty-state"><h2>{params.size ? 'No matching notes' : 'No notes yet'}</h2>
        {import.meta.env.DEV && !author && !params.size && <Link className="text-link" to="example">Read an example note</Link>}</div>}
      <Pagination data={resource.data} page={page} onPage={n => { const next = new URLSearchParams(params); next.set('page', String(n)); setParams(next); }} /></>}
  </>;
}

function NoteBoard({ notes, search, onTopic }: { notes: NoteSummary[]; search: string; onTopic: (tag: string) => void }) {
  const board = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const grid = board.current!;
    // Use short grid rows to pack different heights while keeping DOM and tab order.
    const row = 4;
    const gap = 16;
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        const card = entry.target as HTMLElement;
        card.style.gridRowEnd = `span ${Math.ceil((entry.borderBoxSize[0].blockSize + gap) / row)}`;
      }
      grid.style.gridAutoRows = `${row}px`;
    });
    for (const card of grid.children) observer.observe(card, { box: 'border-box' });
    return () => observer.disconnect();
  }, [notes]);

  return <div className="note-board" ref={board}>
    {notes.map(note => <NoteCard key={note.id} note={note} search={search} onTopic={onTopic} />)}
  </div>;
}

const tones = ['aqua', 'violet', 'gold', 'blue', 'rose', 'mint'];
const cardDate = new Intl.DateTimeFormat('en', { dateStyle: 'medium' });

function noteSeed(id: string) {
  return Array.from(id).reduce((n, char) => (n * 31 + char.charCodeAt(0)) >>> 0, 0);
}

function NoteCard({ note, search, onTopic }: { note: NoteSummary; search: string; onTopic: (tag: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const seed = noteSeed(note.id);
  const topics = expanded ? note.tags : note.tags.slice(0, 2);
  return <article className="note-card" data-tone={tones[seed % tones.length]}>
    {note.pinned && new URLSearchParams(search).has('profile') && <span className="eyebrow">Pinned</span>}
    <h2><Link to={{ pathname: '/notes/' + note.id, search }}>{note.title}</Link></h2>
    {note.excerpt && <p style={{ WebkitLineClamp: 3 + (seed % 5) }}>{note.excerpt}</p>}
    {topics.length > 0 && <div className="note-topics">
      {topics.map(tag => <button key={tag} onClick={() => onTopic(tag)}>{tag}</button>)}
      {note.tags.length > 2 && <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
        aria-label={expanded ? 'Show fewer topics' : `Show ${note.tags.length - 2} more topics`}>
        {expanded ? 'Less' : `+${note.tags.length - 2}`}
      </button>}
    </div>}
    <footer>
      <Link className="note-author" to={profilePath(note.owner)} title={note.owner.displayName}>{note.owner.displayName}</Link>
      <time dateTime={note.updated_at} title={dateLabel(note.updated_at, 'en')}>{cardDate.format(new Date(note.updated_at))}</time>
      <span className="note-views">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        {note.view_count.toLocaleString('en')}<span className="sr-only">{note.view_count === 1 ? ' view' : ' views'}</span>
      </span>
    </footer>
  </article>;
}

function EditNote() {
  const { id } = useParams(); const { user } = useSession();
  const resource = useResource<Note>(`/api/notes/${id}/`);
  return <><Header title="Edit note" /><Feedback resource={resource} />{resource.data && <WriteGate>{resource.data.owner.id === user?.id ? <NoteEditor key={resource.data.id} initial={resource.data} /> : <p>This note belongs to another author.</p>}</WriteGate>}</>;
}

function NoteEditor({ initial }: { initial?: Note }) {
  const { search } = useLocation();
  const navigate = useNavigate(); const mutation = useMutation();
  const [title, setTitle] = useState(initial?.title || ''); const [body, setBody] = useState(initial?.body || '');
  const [tags, setTags] = useState(initial?.tags.join(', ') || ''); const [stars, setStars] = useState<StarSummary[]>(initial?.stars || []);
  const sourceId = initial ? null : new URLSearchParams(search).get('book');
  const source = useResource<Book>(sourceId ? '/api/books/' + encodeURIComponent(sourceId) + '/' : null);
  const [chosen, setChosen] = useState<Book | null>();
  const original = initial?.book ?? source.data ?? null;
  const book = chosen === undefined ? original : chosen;
  const pending = !!sourceId && !source.data;
  const dirty = book?.id !== original?.id || title !== (initial?.title || '') || body !== (initial?.body || '') || tags !== (initial?.tags.join(', ') || '') || JSON.stringify(stars.map(s => s.id)) !== JSON.stringify((initial?.stars || []).map(s => s.id));
  const markSaved = useUnsaved(dirty);
  return <form className="content-form" onSubmit={event => { event.preventDefault(); if (pending) return; void mutation.run(async () => {
    const result = await mutation.send<Note>(initial ? `/api/notes/${initial.id}/` : '/api/notes/', initial ? 'PATCH' : 'POST', { title, body, tags: tags.split(',').map(t => t.trim()).filter(Boolean), star_ids: stars.map(s => s.id), book_id: book?.id ?? null });
    markSaved(); navigate({ pathname: `/notes/${result.id}`, search: sourceId ? "" : search });
  }); }}>
    <label>Title<input value={title} onChange={e => setTitle(e.target.value)} maxLength={160} required /></label>
    {sourceId && <Feedback resource={source} />}
    {book && <div className="actions"><span>Book · {book.title} · {book.author}</span>
      <button type="button" onClick={() => setChosen(null)}>Unlink book</button></div>}
    <MarkdownEditor lineBreaks allowSinglePane label="Note text" value={body} onChange={setBody} />
    <details className="note-options" open={Boolean(initial?.tags.length || initial?.stars.length)}>
      <summary>Topics and links</summary>
      <label>Topics<input value={tags} onChange={e => setTags(e.target.value)} placeholder="math, integration" aria-describedby="topic-help" /></label>
      <p className="muted" id="topic-help">Separate topics with commas. Add up to ten.</p>
      <StarPicker selected={stars} onChange={setStars} />
      {!book && !pending && <BookPicker select={setChosen} />}
    </details>
    {mutation.error && <p className="error-box" role="alert">{mutation.error}</p>}
    <div>
      {!initial && <p className="muted">Anyone can read your published note.</p>}
      <div className="actions"><button className="primary-button" disabled={pending || mutation.busy || !body.trim()} type="submit">{mutation.busy ? 'Saving…' : initial ? 'Save changes' : 'Publish note'}</button><Link to={sourceId ? '/books/' + encodeURIComponent(sourceId) : { pathname: initial ? `/notes/${initial.id}` : '/notes', search }}>Cancel</Link></div>
    </div>
  </form>;
}

function NoteDetail() {
  const { search } = useLocation();
  const { id } = useParams(); const { user, csrfToken } = useSession(); const navigate = useNavigate(); const mutation = useMutation();
  const resource = useResource<Note>(`/api/notes/${id}/`); const note = resource.data;
  const counted = useRef<string | null>(null);
  useEffect(() => {
    if (!note || !csrfToken || user?.id === note.owner.id || counted.current === note.id) return;
    counted.current = note.id;
    // A failed counter update must never interrupt reading.
    void api(`/api/notes/${note.id}/views/`, { method: 'POST', headers: { 'X-CSRFToken': csrfToken } }).catch(() => {});
  }, [note, csrfToken, user?.id]);
  const backParams = new URLSearchParams(search);
  const backPath = note && backParams.has('profile') ? appPath(note.owner, 'notes') : '/notes';
  backParams.delete('profile');
  const back = { pathname: backPath, search: backParams.toString() };
  return <><Link className="back-link" to={back}>← Back to notes</Link><Feedback resource={resource} />{note && <>
    <article className="note-sheet" data-tone={tones[noteSeed(note.id) % tones.length]}>
    {note.book && <Link className="text-link" to={'/books/' + note.book.id}>Book · {note.book.title}</Link>}
    <Header title={note.title} /><p className="meta"><Link className="text-link" to={profilePath(note.owner)}>{note.owner.displayName}</Link> · Updated {dateLabel(note.updated_at, 'en')}</p>
    <div className="tags">{note.tags.map(tag => <Link key={tag} to={`/notes?tag=${encodeURIComponent(tag)}`}>{tag}</Link>)}</div>
    <div className="reading-content"><Markdown lineBreaks text={note.body} /></div>
    {note.stars.length > 0 && <div className="related"><h2>Linked stars</h2>{note.stars.map(star => <Link key={star.id} to={`/easy-work/stars/${star.id}`}>✦ {star.title}</Link>)}</div>}
    <div className="actions"><CopyMarkdown text={note.body} /><ReportMenu kind="note" target={note.id} owner={note.owner.id} />{user?.id === note.owner.id && <><Link className="note-edit" to={{ pathname: "edit", search }}>Edit note</Link>
      <button disabled={mutation.busy} onClick={() => void mutation.run(async () => {
        const result = await mutation.send<{ pinned: boolean }>(`/api/notes/${id}/pin/`, 'POST', { pinned: !note.pinned });
        resource.replaceData({ ...note, pinned: result.pinned });
      })}>{note.pinned ? 'Unpin from profile' : 'Pin to profile'}</button>
      <button className="danger" disabled={mutation.busy} onClick={() => {
      if (window.confirm('Delete this note and all its comments? This cannot be undone.')) void mutation.run(async () => { await mutation.send(`/api/notes/${id}/`, 'DELETE'); navigate(back); });
    }}>Delete note</button></>}</div>
    {mutation.error && <p role="alert">{mutation.error}</p>}</article><Comments key={id} noteId={id!} />
  </>}</>;
}

function Comments({ noteId }: { noteId: string }) {
  const { user } = useSession(); const [page, setPage] = useState(1); const [body, setBody] = useState('');
  const [editing, setEditing] = useState<Comment | null>(null); const [editText, setEditText] = useState('');
  const mutation = useMutation(); const resource = useResource<Page<Comment>>(`/api/notes/${noteId}/comments/?page=${page}`);
  const [notice, setNotice] = useState(''); useUnsaved(!!body || (!!editing && editText !== editing.body));
  const [writing, setWriting] = useState(false);
  const editor = useRef<HTMLFormElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (writing) editor.current?.querySelector('textarea')?.focus();
  }, [writing]);
  function closeEditor() {
    setBody('');
    setWriting(false);
    addButton.current?.focus();
  }
  return <section className="comments">
    <div className="section-heading">
      <h2>Comments {resource.data && <small>{resource.data.count}</small>}</h2>
      <button ref={addButton} aria-expanded={writing} disabled={mutation.busy || !!editing} onClick={() => {
        if (!writing) { setNotice(''); setWriting(true); }
        else if (!body.trim() || window.confirm('Discard your comment?')) closeEditor();
      }}>{writing ? 'Cancel' : 'Add comment'}</button>
    </div>
    {writing && <WriteGate><form ref={editor} onSubmit={event => {
      event.preventDefault();
      void mutation.run(async () => {
        await mutation.send(`/api/notes/${noteId}/comments/`, 'POST', { body });
        closeEditor();
        setNotice('Comment saved.');
        setPage(Math.ceil(((resource.data?.count || 0) + 1) / 20));
        resource.reload();
      });
    }}>
      <MarkdownEditor label="New comment" value={body} onChange={setBody} maxLength={10000} allowSinglePane />
      <button className="primary-button" disabled={mutation.busy || !body.trim()}>Post comment</button>
    </form></WriteGate>}
    <Feedback resource={resource} />
    {resource.data && <><div className="card-list">{resource.data.results.map(comment => <article className="comment" key={comment.id}>
      <p className="meta"><Link className="text-link" to={profilePath(comment.owner)}>{comment.owner.displayName}</Link> · {dateLabel(comment.created_at, 'en')}</p>
      {editing?.id === comment.id ? <form onSubmit={event => { event.preventDefault(); void mutation.run(async () => {
        await mutation.send(`/api/notes/${noteId}/comments/${comment.id}/`, 'PATCH', { body: editText }); setEditing(null); resource.reload();
      }); }}><MarkdownEditor label="Edit comment" value={editText} onChange={setEditText} maxLength={10000} />
        <div className="actions"><button disabled={mutation.busy || !editText.trim()}>Save comment</button><button type="button" onClick={() => { if (editText === comment.body || window.confirm('Discard your comment changes?')) setEditing(null); }}>Cancel editing</button></div></form>
        : <><Markdown text={comment.body} /><div className="actions"><CopyMarkdown text={comment.body} /><ReportMenu kind="comment" target={comment.id} owner={comment.owner.id} />{user?.id === comment.owner.id && <>
          <button disabled={writing || !!editing} onClick={() => { setEditing(comment); setEditText(comment.body); }}>Edit comment</button>
          <button disabled={mutation.busy} className="danger" onClick={() => { if (window.confirm('Delete this comment?')) void mutation.run(async () => {
            await mutation.send(`/api/notes/${noteId}/comments/${comment.id}/`, 'DELETE'); if (resource.data?.results.length === 1 && page > 1) setPage(page - 1); else resource.reload();
          }); }}>Delete comment</button></>}</div></>}
    </article>)}</div><Pagination data={resource.data} page={page} onPage={setPage} />{resource.data.count === 0 && <p className="muted">No comments yet.</p>}</>}
    {mutation.error && <p role="alert" className="error-box">{mutation.error}</p>}<p role="status">{notice}</p>
  </section>;
}
