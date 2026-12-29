import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useSession } from '../auth/Session';
import { ReportMenu } from '../moderation/ReportMenu';
import { dateLabel, useMutation } from '../../shared/api';
import { CopyMarkdown, Feedback } from '../../shared/Content';
import { Markdown } from '../../shared/Markdown';
import { appPath, profilePath } from '../../shared/profile';
import { Comments } from './Comments';
import { NoteHeader, noteAppearance } from './notePresentation';
import { deleteNote, pinNote, recordView, useNote } from './notesApi';

export function NoteDetail() {
  const { search } = useLocation();
  const { id } = useParams(); const { user, csrfToken } = useSession(); const navigate = useNavigate(); const mutation = useMutation();
  const resource = useNote(id!); const note = resource.data;
  const counted = useRef<string | null>(null);
  useEffect(() => {
    if (!note || !csrfToken || user?.id === note.owner.id || counted.current === note.id) return;
    counted.current = note.id;
    // A failed counter update must never interrupt reading.
    void recordView(note.id, csrfToken).catch(() => {});
  }, [note, csrfToken, user?.id]);
  const backParams = new URLSearchParams(search);
  const backPath = note && backParams.has('profile') ? appPath(note.owner, 'notes') : '/notes';
  backParams.delete('profile');
  const back = { pathname: backPath, search: backParams.toString() };
  return <><Link className="back-link" to={back}>← Back to notes</Link><Feedback resource={resource} />{note && <>
    <article className="note-sheet" data-tone={noteAppearance(note.id).tone}>
    {note.book && <Link className="text-link" to={'/books/' + note.book.id}>Book · {note.book.title}</Link>}
    <NoteHeader title={note.title} /><p className="meta"><Link className="text-link" to={profilePath(note.owner)}>{note.owner.displayName}</Link> · Updated {dateLabel(note.updated_at, 'en')}</p>
    <div className="tags">{note.tags.map(tag => <Link key={tag} to={`/notes?tag=${encodeURIComponent(tag)}`}>{tag}</Link>)}</div>
    <div className="reading-content"><Markdown text={note.body} /></div>
    {note.stars.length > 0 && <div className="related"><h2>Linked stars</h2>{note.stars.map(star => <Link key={star.id} to={`/easy-work/stars/${star.id}`}>✦ {star.title}</Link>)}</div>}
    <div className="actions"><CopyMarkdown text={note.body} /><ReportMenu kind="note" target={note.id} owner={note.owner.id} />{user?.id === note.owner.id && <><Link className="note-edit" to={{ pathname: "edit", search }}>Edit note</Link>
      <button disabled={mutation.busy} onClick={() => void mutation.run(async () => {
        const result = await pinNote(mutation.send, note.id, !note.pinned);
        resource.replaceData({ ...note, pinned: result.pinned });
      })}>{note.pinned ? 'Unpin from profile' : 'Pin to profile'}</button>
      <button className="danger" disabled={mutation.busy} onClick={() => {
      if (window.confirm('Delete this note and all its comments? This cannot be undone.')) void mutation.run(async () => { await deleteNote(mutation.send, note.id); navigate(back); });
    }}>Delete note</button></>}</div>
    {mutation.error && <p role="alert">{mutation.error}</p>}</article><Comments key={note.id} noteId={note.id} />
  </>}</>;
}
