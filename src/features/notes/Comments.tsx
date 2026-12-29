import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useSession } from '../auth/Session';
import { ReportMenu } from '../moderation/ReportMenu';
import { dateLabel, useMutation, type Comment } from '../../shared/api';
import { CopyMarkdown, Feedback, Pagination, WriteGate, useUnsaved } from '../../shared/Content';
import { Markdown, MarkdownEditor } from '../../shared/Markdown';
import { profilePath } from '../../shared/profile';
import { deleteComment, saveComment, useComments } from './notesApi';

export function Comments({ noteId }: { noteId: string }) {
  const { user } = useSession(); const [page, setPage] = useState(1); const [body, setBody] = useState('');
  const [editing, setEditing] = useState<Comment | null>(null); const [editText, setEditText] = useState('');
  const mutation = useMutation(); const resource = useComments(noteId, page);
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
    {writing && <WriteGate><form ref={editor} inert={mutation.busy} aria-busy={mutation.busy} onSubmit={event => {
      event.preventDefault();
      void mutation.run(async () => {
        await saveComment(mutation.send, noteId, body);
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
      {editing?.id === comment.id ? <form inert={mutation.busy} aria-busy={mutation.busy} onSubmit={event => { event.preventDefault(); void mutation.run(async () => {
        await saveComment(mutation.send, noteId, editText, comment.id); setEditing(null); resource.reload();
      }); }}><MarkdownEditor label="Edit comment" value={editText} onChange={setEditText} maxLength={10000} />
        <div className="actions"><button disabled={mutation.busy || !editText.trim()}>Save comment</button><button type="button" onClick={() => { if (editText === comment.body || window.confirm('Discard your comment changes?')) setEditing(null); }}>Cancel editing</button></div></form>
        : <><Markdown text={comment.body} /><div className="actions"><CopyMarkdown text={comment.body} /><ReportMenu kind="comment" target={comment.id} owner={comment.owner.id} />{user?.id === comment.owner.id && <>
          <button disabled={mutation.busy || writing || !!editing} onClick={() => { setEditing(comment); setEditText(comment.body); }}>Edit comment</button>
          <button disabled={mutation.busy} className="danger" onClick={() => { if (window.confirm('Delete this comment?')) void mutation.run(async () => {
            await deleteComment(mutation.send, noteId, comment.id); if (resource.data?.results.length === 1 && page > 1) setPage(page - 1); else resource.reload();
          }); }}>Delete comment</button></>}</div></>}
    </article>)}</div><Pagination data={resource.data} page={page} onPage={setPage} />{resource.data.count === 0 && <p className="muted">No comments yet.</p>}</>}
    {mutation.error && <p role="alert" className="error-box">{mutation.error}</p>}<p role="status">{notice}</p>
  </section>;
}
