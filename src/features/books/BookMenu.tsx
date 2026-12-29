import { useRef } from 'react';
import { useNavigate } from 'react-router';
import { useSession } from '../auth/Session';
import { ReportMenu } from '../moderation/ReportMenu';
import { useMutation } from '../../shared/api';
import type { Detail } from './common';

export function BookMenu({ book, reload }: { book: Detail; reload: () => void }) {
  const { user } = useSession();
  const navigate = useNavigate();
  const { busy, run, send, error } = useMutation();
  const menu = useRef<HTMLDetailsElement>(null);
  const editor = useRef<HTMLDialogElement>(null);
  const management = book.management;
  if (!user?.isModerator || !management) return <ReportMenu kind="book" target={book.id} />;

  const { version, inUse } = management;
  const path = `/api/books/${book.id}/manage/`;
  function remove() {
    const question = inUse
      ? 'Hide this book from the catalogue, shelves, notes and maps? You can restore it in Admin.'
      : 'Permanently delete this unused book from the catalogue? This cannot be undone.';
    if (!window.confirm(question)) return;
    void run(async () => {
      await send(path, 'POST', { action: inUse ? 'hide' : 'delete', version });
      navigate('/books/explore', { replace: true });
    });
  }
  return <>
    <details className="report-menu" ref={menu}>
      <summary aria-label="More options for this book">•••</summary>
      <div className="actions">
        <button disabled={busy} onClick={() => {
          menu.current!.open = false;
          menu.current!.querySelector('summary')?.focus();
          editor.current!.showModal();
        }}>Edit book</button>
        <button className="danger" disabled={busy} onClick={remove}>{inUse ? 'Hide book' : 'Delete book'}</button>
      </div>
      {error && <p role="alert">{error} <button onClick={reload}>Refresh</button></p>}
    </details>
    <dialog className="report-dialog" ref={editor} aria-label="Edit book"
      onCancel={event => { if (busy) event.preventDefault(); }}>
      <form className="content-form" onSubmit={event => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget));
        void run(async () => {
          await send(path, 'POST', { action: 'edit', version, fields: { ...data, pages: Number(data.pages) || null } });
          editor.current?.close();
          reload();
        });
      }}>
        <h2>Edit book</h2>
        <p className="meta">Updates the shared catalogue. Changing pages replaces personal page counts. Reading history stays intact.</p>
        <fieldset disabled={busy}>
          <label>Title<input name="title" defaultValue={book.title} maxLength={240} required /></label>
          <label>Author<input name="author" defaultValue={book.author} maxLength={160} required /></label>
          <label>ISBN<input name="isbn" defaultValue={book.isbn} maxLength={32} /></label>
          <label>Pages<input type="number" name="pages" min="1" max="1000000" defaultValue={book.pages ?? ''} /></label>
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <button type="reset" onClick={() => editor.current?.close()}>Cancel</button>
            <button className="primary-button">Save book</button>
          </div>
        </fieldset>
      </form>
    </dialog>
  </>;
}
