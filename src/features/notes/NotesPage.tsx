import { useState } from 'react';
import { Link, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { useSession } from '../auth/Session';
import { dateLabel, useMutation, useResource } from '../../shared/api';
import type { Comment, Note, NoteSummary, Page, StarSummary } from '../../shared/api';
import { CopyMarkdown, Feedback, Markdown, MarkdownEditor, Pagination, useUnsaved, WriteGate } from '../../shared/Content';
import exampleNote from './example-note.md?raw';
import { StarPicker } from '../easy-work/StarPicker';

export function NotesPage() {
  return <section className="content-page feature-page notes-page"><Routes>
    <Route index element={<NoteList />} />
    {import.meta.env.DEV && <Route path="example" element={<>
      <Link className="back-link" to="/notes">← Back to notes</Link>
      <Header title="Why does a shadow change length?" />
      <article className="reading-content"><Markdown text={exampleNote} /></article>
    </>} />}
    <Route path="new" element={<><Header title="New note" /><WriteGate><NoteEditor /></WriteGate></>} />
    <Route path=":id/edit" element={<EditNote />} />
    <Route path=":id" element={<NoteDetail />} />
    <Route path="*" element={<p>Page not found. <Link to="/notes">Back to notes</Link></p>} />
  </Routes></section>;
}

function Header({ title }: { title: string }) {
  return <header className="page-heading"><h1>{title}</h1></header>;
}

function NoteList() {
  const { search } = useLocation();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const resource = useResource<Page<NoteSummary>>(`/api/notes/?${params}`);
  return <><header className="page-heading toolbar">
      <h1>Notes</h1>
      <Link className="primary-button" to={{ pathname: "new", search }}>New note</Link>
    </header>
    <form key={params.toString()} className="filter-bar" onSubmit={event => {
      event.preventDefault(); const form = new FormData(event.currentTarget); const next = new URLSearchParams();
      if (form.get('q')) next.set('q', String(form.get('q')));
      for (const tag of String(form.get('tags') || '').split(',').map(t => t.trim()).filter(Boolean)) next.append('tag', tag);
      if (params.get('star')) next.set('star', params.get('star')!);
      setParams(next);
    }}><label>Search notes<input name="q" defaultValue={params.get('q') || ''} placeholder="Title or text" /></label>
      <label>Topics<input name="tags" defaultValue={params.getAll('tag').join(', ')} placeholder="math, integration" /></label><button type="submit">Search</button>
      {params.size > 0 && <button type="button" onClick={() => setParams({})}>Clear</button>}
    </form>
    {params.get('star') && <p className="callout">Showing notes linked to <Link to={`/easy-work/stars/${params.get('star')}`}>this star</Link>.</p>}
    <Feedback resource={resource} />
    {resource.data && <><div className="card-list">{resource.data.results.map(note => <article className="content-card" key={note.id}>
      <p className="meta">{note.owner.displayName} · {dateLabel(note.updated_at, 'en')}</p><h2><Link to={{ pathname: note.id, search }}>{note.title}</Link></h2>
      <div className="tags">{note.tags.map(tag => <button key={tag} onClick={() => { const next = new URLSearchParams(params); next.delete('page'); next.delete('tag'); next.append('tag', tag); setParams(next); }}>{tag}</button>)}</div>
    </article>)}</div>{!resource.data.count && <div className="empty-state"><h2>{params.size ? 'No matching notes' : 'No notes yet'}</h2>
        {import.meta.env.DEV && !params.size && <Link className="text-link" to="example">Read an example note</Link>}</div>}
      <Pagination data={resource.data} page={page} onPage={n => { const next = new URLSearchParams(params); next.set('page', String(n)); setParams(next); }} /></>}
  </>;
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
  const dirty = title !== (initial?.title || '') || body !== (initial?.body || '') || tags !== (initial?.tags.join(', ') || '') || JSON.stringify(stars.map(s => s.id)) !== JSON.stringify((initial?.stars || []).map(s => s.id));
  const markSaved = useUnsaved(dirty);
  return <form className="content-form" onSubmit={event => { event.preventDefault(); void mutation.run(async () => {
    const result = await mutation.send<Note>(initial ? `/api/notes/${initial.id}/` : '/api/notes/', initial ? 'PATCH' : 'POST', { title, body, tags: tags.split(',').map(t => t.trim()).filter(Boolean), star_ids: stars.map(s => s.id) });
    markSaved(); navigate({ pathname: `/notes/${result.id}`, search });
  }); }}>
    <label>Title<input value={title} onChange={e => setTitle(e.target.value)} maxLength={160} required /></label>
    <MarkdownEditor allowSinglePane label="Note text" value={body} onChange={setBody} />
    <details className="note-options" open={Boolean(initial?.tags.length || initial?.stars.length)}>
      <summary>Topics and links</summary>
      <label>Topics<input value={tags} onChange={e => setTags(e.target.value)} placeholder="math, integration" aria-describedby="topic-help" /></label>
      <p className="muted" id="topic-help">Separate topics with commas. Add up to ten.</p>
      <StarPicker selected={stars} onChange={setStars} />
    </details>
    {mutation.error && <p className="error-box" role="alert">{mutation.error}</p>}
    <div>
      {!initial && <p className="muted">Anyone can read your published note.</p>}
      <div className="actions"><button className="primary-button" disabled={mutation.busy || !body.trim()} type="submit">{mutation.busy ? 'Saving…' : initial ? 'Save changes' : 'Publish note'}</button><Link to={{ pathname: initial ? `/notes/${initial.id}` : '/notes', search }}>Cancel</Link></div>
    </div>
  </form>;
}

function NoteDetail() {
  const { search } = useLocation();
  const { id } = useParams(); const { user } = useSession(); const navigate = useNavigate(); const mutation = useMutation();
  const resource = useResource<Note>(`/api/notes/${id}/`); const note = resource.data;
  return <><Link className="back-link" to={{ pathname: "/notes", search }}>← Back to notes</Link><Feedback resource={resource} />{note && <>
    <Header title={note.title} /><p className="meta">{note.owner.displayName} · Updated {dateLabel(note.updated_at, 'en')}</p>
    <div className="tags">{note.tags.map(tag => <Link key={tag} to={`/notes?tag=${encodeURIComponent(tag)}`}>{tag}</Link>)}</div>
    <article className="reading-content"><Markdown text={note.body} /></article>
    {note.stars.length > 0 && <div className="related"><h2>Linked stars</h2>{note.stars.map(star => <Link key={star.id} to={`/easy-work/stars/${star.id}`}>✦ {star.title}</Link>)}</div>}
    <div className="actions"><CopyMarkdown text={note.body} />{user?.id === note.owner.id && <><Link to={{ pathname: "edit", search }}>Edit note</Link><button className="danger" disabled={mutation.busy} onClick={() => {
      if (window.confirm('Delete this note and all its comments? This cannot be undone.')) void mutation.run(async () => { await mutation.send(`/api/notes/${id}/`, 'DELETE'); navigate({ pathname: '/notes', search }); });
    }}>Delete note</button></>}</div>
    {mutation.error && <p role="alert">{mutation.error}</p>}<Comments key={id} noteId={id!} />
  </>}</>;
}

function Comments({ noteId }: { noteId: string }) {
  const { user } = useSession(); const [page, setPage] = useState(1); const [body, setBody] = useState('');
  const [editing, setEditing] = useState<Comment | null>(null); const [editText, setEditText] = useState('');
  const mutation = useMutation(); const resource = useResource<Page<Comment>>(`/api/notes/${noteId}/comments/?page=${page}`);
  const [notice, setNotice] = useState(''); useUnsaved(!!body || (!!editing && editText !== editing.body));
  return <section className="comments"><h2>Comments</h2><Feedback resource={resource} />
    {resource.data && <><div className="card-list">{resource.data.results.map(comment => <article className="comment" key={comment.id}>
      <p className="meta">{comment.owner.displayName} · {dateLabel(comment.created_at, 'en')}</p>
      {editing?.id === comment.id ? <form onSubmit={event => { event.preventDefault(); void mutation.run(async () => {
        await mutation.send(`/api/notes/${noteId}/comments/${comment.id}/`, 'PATCH', { body: editText }); setEditing(null); resource.reload();
      }); }}><MarkdownEditor label="Edit comment" value={editText} onChange={setEditText} maxLength={10000} />
        <div className="actions"><button disabled={mutation.busy || !editText.trim()}>Save comment</button><button type="button" onClick={() => { if (editText === comment.body || window.confirm('Discard your comment changes?')) setEditing(null); }}>Cancel editing</button></div></form>
        : <><Markdown text={comment.body} /><div className="actions"><CopyMarkdown text={comment.body} />{user?.id === comment.owner.id && <>
          <button disabled={!!editing} onClick={() => { setEditing(comment); setEditText(comment.body); }}>Edit comment</button>
          <button disabled={mutation.busy} className="danger" onClick={() => { if (window.confirm('Delete this comment?')) void mutation.run(async () => {
            await mutation.send(`/api/notes/${noteId}/comments/${comment.id}/`, 'DELETE'); if (resource.data?.results.length === 1 && page > 1) setPage(page - 1); else resource.reload();
          }); }}>Delete comment</button></>}</div></>}
    </article>)}</div><Pagination data={resource.data} page={page} onPage={setPage} />{resource.data.count === 0 && <p className="muted">No comments yet.</p>}</>}
    <WriteGate><form onSubmit={event => { event.preventDefault(); void mutation.run(async () => {
      await mutation.send(`/api/notes/${noteId}/comments/`, 'POST', { body }); setBody(''); setNotice('Comment saved.');
      const last = Math.ceil(((resource.data?.count || 0) + 1) / 20); setPage(last); resource.reload();
    }); }}><MarkdownEditor label="New comment" value={body} onChange={setBody} maxLength={10000} /><button disabled={mutation.busy || !body.trim()}>Add comment</button></form></WriteGate>
    {mutation.error && <p role="alert" className="error-box">{mutation.error}</p>}<p role="status">{notice}</p>
  </section>;
}
