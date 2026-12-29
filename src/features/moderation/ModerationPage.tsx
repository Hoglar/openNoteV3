import './moderation.css';
import { useState } from 'react';
import { Link } from 'react-router';
import { useSession } from '../auth/Session';
import { dateLabel, useMutation, useResource, type Page } from '../../shared/api';
import { Feedback, Pagination } from '../../shared/Content';
import { Dashboard, System } from './Overview';
import { reasons } from './reasons';

type Row = {
  id: number; kind: 'note' | 'comment' | 'book'; bookId?: string; title: string; body: string; author: string;
  reason: keyof typeof reasons; reported: string; edited: boolean; version: string;
};

const sections = { dashboard: 'Dashboard', open: 'Open reports', hidden: 'Hidden content', system: 'System' } as const;
type Section = keyof typeof sections;

export default function ModerationPage({ mine = false }: { mine?: boolean }) {
  const { user, loading } = useSession();
  const [section, setSection] = useState<Section>('dashboard');
  if (loading) return <p role="status">Loading…</p>;
  if (!user || (!mine && !user.isModerator)) return <section className="content-page">
    <h1>Access restricted</h1><Link to="/">Back to home</Link>
  </section>;
  const mode = mine ? 'mine' : section;
  return <section className="content-page feature-page moderation">
    <header className="page-heading">
      <p className="eyebrow">{mine ? 'My account' : 'Admin'}</p>
      <h1>{mine ? 'My hidden content' : sections[section]}</h1>
    </header>
    {mine ? <p>These items are hidden from public view. <Link className="text-link" to="/guidelines">Community guidelines</Link></p>
      : <div className="actions admin-tabs" role="group" aria-label="Admin sections">
        {(Object.keys(sections) as Section[]).map(key =>
          <button key={key} aria-pressed={section === key} onClick={() => setSection(key)}>{sections[key]}</button>)}
      </div>}
    {mode === 'dashboard' ? <Dashboard key={user.id} /> : mode === 'system' ? <System key={user.id} /> :
      <Queue key={user.id + mode} mode={mode} />}
  </section>;
}

function Queue({ mode }: { mode: 'mine' | 'hidden' | 'open' }) {
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState('');
  const base = '/api/moderation/' + (mode === 'mine' ? 'mine/' : 'queue/');
  const resource = useResource<Page<Row>>(base + '?status=' + mode + '&page=' + page);
  const mutation = useMutation();
  function decide(row: Row, action: 'delete' | 'hide' | 'restore' | 'dismiss') {
    if (action === 'delete' && !window.confirm('Permanently delete this ' + row.kind + (row.kind === 'note' ? ' and all its comments?' : '?'))) return;
    if (action === 'hide' && row.kind === 'book' && !window.confirm('Hide this book from the catalogue, shelves, notes and maps?')) return;
    setNotice('');
    void mutation.run(async () => {
      const path = base + row.id + '/';
      if (action === 'delete') await mutation.send(path, 'DELETE');
      else await mutation.send(path, 'POST', { action, version: row.version });
      setNotice({ delete: 'Deleted.', hide: 'Hidden from public view.', restore: 'Restored.', dismiss: 'Report dismissed.' }[action]);
      if (page > 1) setPage(1);
      else resource.reload();
    });
  }
  return <>
    <p role="status">{notice}</p>
    <Feedback resource={resource} />
    {mutation.error && <p role="alert">{mutation.error} <button onClick={resource.reload}>Refresh</button></p>}
    {resource.data && <>
      {!resource.data.count && <p className="empty-state">{mode === 'open' ? 'No open reports.' : 'No hidden content.'}</p>}
      {resource.data.results.map(row => <article className="review-item" key={row.id}>
        <p className="eyebrow">{reasons[row.reason]}</p>
        <h2>{row.title || 'Comment'}</h2>
        <p className="meta">{row.author} · {row.reason === 'admin' ? 'Hidden' : 'Reported'} {dateLabel(row.reported, 'en')}</p>
        {row.edited && <p className="callout">Edited after reporting. You are reading the current version.</p>}
        <pre tabIndex={0}>{row.body}</pre>
        <div className="actions">
          {mode === 'open' ? <>
            {row.bookId && <Link className="text-link" to={'/books/' + row.bookId}>Open book</Link>}
            <button disabled={mutation.busy} onClick={() => decide(row, 'dismiss')}>Dismiss report</button>
            <button className="danger" disabled={mutation.busy} onClick={() => decide(row, 'hide')}>Hide {row.kind}</button>
          </> : mode === 'mine'
            ? <button className="danger" disabled={mutation.busy} onClick={() => decide(row, 'delete')}>Delete {row.kind}</button>
            : <button disabled={mutation.busy} onClick={() => decide(row, 'restore')}>Restore {row.kind}</button>}
        </div>
      </article>)}
      <Pagination data={resource.data} page={page} onPage={setPage} />
    </>}
  </>;
}
