import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useSession } from '../auth/Session';
import { useResource, type Book, type Note, type StarSummary } from '../../shared/api';
import { Feedback, WriteGate } from '../../shared/Content';
import { BookPicker } from '../../shared/BookPicker';
import { MarkdownEditor } from '../../shared/Markdown';
import { useEditorSave } from '../../shared/useEditorSave';
import { StarPicker } from './StarPicker';
import { TopicField } from './TopicField';
import { NoteHeader } from './notePresentation';
import { saveNote, useNote } from './notesApi';

export function EditNote() {
  const { id } = useParams(); const { user } = useSession();
  const resource = useNote(id!);
  return <><NoteHeader title="Edit note" /><Feedback resource={resource} />{resource.data && <WriteGate>{resource.data.owner.id === user?.id ? <NoteEditor key={resource.data.id} initial={resource.data} /> : <p>This note belongs to another author.</p>}</WriteGate>}</>;
}

export function NoteEditor({ initial }: { initial?: Note }) {
  const { search } = useLocation();
  const navigate = useNavigate();
  const [title, setTitle] = useState(initial?.title || ''); const [body, setBody] = useState(initial?.body || '');
  const [tags, setTags] = useState(initial?.tags.join(', ') || ''); const [stars, setStars] = useState<StarSummary[]>(initial?.stars || []);
  const sourceId = initial ? null : new URLSearchParams(search).get('book');
  const source = useResource<Book>(sourceId ? '/api/books/' + encodeURIComponent(sourceId) + '/' : null);
  const [chosen, setChosen] = useState<Book | null>();
  const original = initial?.book ?? source.data ?? null;
  const book = chosen === undefined ? original : chosen;
  const pending = !!sourceId && !source.data;
  const originalStars = initial?.stars ?? [];
  const dirty = book?.id !== original?.id || title !== (initial?.title || '') ||
    body !== (initial?.body || '') || tags !== (initial?.tags.join(', ') || '') ||
    stars.length !== originalStars.length || stars.some((star, i) => star.id !== originalStars[i].id);
  const { save, busy, error } = useEditorSave(dirty);
  return <form className="content-form" inert={busy} aria-busy={busy} onSubmit={event => {
    event.preventDefault();
    if (pending) return;
    save(event.currentTarget, send => saveNote(send, initial?.id, {
      title, body, tags: tags.split(',').map(t => t.trim()).filter(Boolean),
      star_ids: stars.map(s => s.id), book_id: book?.id ?? null,
    }), result => navigate({ pathname: `/notes/${result.id}`, search: sourceId ? '' : search }));
  }}>
    <div className="note-heading-fields">
      <label>Title<input value={title} onChange={e => setTitle(e.target.value)} maxLength={160} required /></label>
      <TopicField value={tags} onChange={setTags} />
    </div>
    {sourceId && <Feedback resource={source} />}
    {book && <div className="actions"><span>Book · {book.title} · {book.author}</span>
      <button type="button" onClick={() => setChosen(null)}>Unlink book</button></div>}
    <MarkdownEditor allowSinglePane label="Note text" value={body} onChange={setBody} />
    <details className="note-options" open={Boolean(initial?.stars.length)}>
      <summary>Links</summary>
      <StarPicker selected={stars} onChange={setStars} />
      {!book && !pending && <BookPicker select={setChosen} />}
    </details>
    {error && <p className="error-box" role="alert">{error}</p>}
    <div>
      {!initial && <p className="muted">Anyone can read your published note.</p>}
      <div className="actions"><button className="primary-button" disabled={pending || busy || !body.trim()} type="submit">{busy ? 'Saving…' : initial ? 'Save changes' : 'Publish note'}</button><Link to={sourceId ? '/books/' + encodeURIComponent(sourceId) : { pathname: initial ? `/notes/${initial.id}` : '/notes', search }}>Cancel</Link></div>
    </div>
  </form>;
}
