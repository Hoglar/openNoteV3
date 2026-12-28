import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useBlocker } from 'react-router';
import { useContentText } from './contentLanguage';
import { useSession } from '../features/auth/Session';
import type { Page } from './api';

export function useUnsaved(dirty: boolean, discard?: () => void) {
  const copy = useContentText();
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const blocker = useBlocker(() => dirtyRef.current);
  useEffect(() => {
    if (blocker.state === 'blocked') {
      if (window.confirm(copy.discard)) { discard?.(); blocker.proceed(); }
      else blocker.reset();
    }
  }, [blocker, copy, discard]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirtyRef.current) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);
  return () => { dirtyRef.current = false; };
}

export function WriteGate({ children }: { children: ReactNode }) {
  const copy = useContentText();
  const { user, loading, error } = useSession();
  if (loading) return <p role="status">{copy.checking}</p>;
  if (error) return <p role="alert">{error} <Link to="/login">{copy.openLogin}</Link></p>;
  if (!user || user.needsDisplayName) return <p className="callout"><Link to="/login">{user ? copy.chooseName : copy.signIn}</Link>{' '}{copy.writeHint}</p>;
  return children;
}

export function Feedback({ resource }: { resource: { loading: boolean; error: string | null; reload: () => void } }) {
  const copy = useContentText();
  if (resource.loading) return <p role="status">{copy.loading}</p>;
  if (resource.error) return <div className="error-box" role="alert">{resource.error} <button type="button" onClick={resource.reload}>{copy.retry}</button></div>;
  return null;
}

export function Pagination({ data, page, onPage }: { data: Page<unknown>; page: number; onPage: (page: number) => void }) {
  const copy = useContentText();
  if (data.count <= 20) return null;
  return <nav className="pagination" aria-label={copy.pages}><button type="button" disabled={!data.previous} onClick={() => onPage(page - 1)}>{copy.previous}</button>
    <span>{copy.page} {page} · {data.count} {copy.results}</span><button type="button" disabled={!data.next} onClick={() => onPage(page + 1)}>{copy.next}</button></nav>;
}

export function CopyMarkdown({ text }: { text: string }) {
  const copy = useContentText();
  const [message, setMessage] = useState('');
  return <span className="copy-control"><button type="button" onClick={async () => {
    try { await navigator.clipboard.writeText(text); setMessage(copy.copied); }
    catch { setMessage(copy.copyFailed); }
  }}>{copy.copy}</button><span role="status">{message}</span>{message === copy.copyFailed && <textarea aria-label={copy.copySource} value={text} readOnly />}</span>;
}
