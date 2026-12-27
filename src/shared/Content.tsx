import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useBlocker } from 'react-router';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { useContentText } from './contentLanguage';
import { useSession } from '../features/auth/Session';
import type { Page } from './api';

export function Markdown({ text, compact = false }: { text: string; compact?: boolean }) {
  const Wrapper = compact ? 'span' : 'div';
  return <Wrapper className={compact ? 'exercise-summary' : 'markdown'}><ReactMarkdown skipHtml
    disallowedElements={compact ? ['img', 'a', 'input', 'p', 'div', 'pre', 'blockquote', 'ul', 'ol', 'li', 'hr',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'table', 'tr', 'th', 'td', 'thead', 'tbody'] : ['img']} unwrapDisallowed={compact}
    remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[[rehypeKatex, { trust: false, maxExpand: 500, maxSize: 10, strict: 'error' }]]}
    components={{ a: ({ children, href }) => <a href={href} rel="noopener noreferrer">{children}</a> }}>{text}</ReactMarkdown></Wrapper>;
}

type MarkdownEditorProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  allowSinglePane?: boolean;
};

export function MarkdownEditor({ label, value, onChange, maxLength = 50000, allowSinglePane = false }: MarkdownEditorProps) {
  const copy = useContentText();
  const [preview, setPreview] = useState(false);
  const [splitView, setSplitView] = useState(true);
  const id = useId();
  return <div className={`markdown-editor ${preview ? 'show-preview' : ''} ${splitView ? '' : 'source-only'}`}>
    {allowSinglePane && <button className="editor-layout-toggle" type="button"
      aria-expanded={splitView} aria-controls={`${id}-preview`} onClick={() => setSplitView(!splitView)}>
      {splitView ? copy.hidePreview : copy.showPreview}
    </button>}
    <div className="editor-tabs" role="group" aria-label={`${label}: ${copy.view}`}>
      <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)}>{copy.write}</button>
      <button type="button" aria-pressed={preview} onClick={() => setPreview(true)}>{copy.preview}</button>
    </div>
    <div className="editor-source"><label htmlFor={id}>{label}</label><textarea id={id} value={value} onChange={e => onChange(e.target.value)} maxLength={maxLength} rows={10} /></div>
    <div className="editor-preview" id={`${id}-preview`}><span className="field-label"><span className="preview-source">{label} · </span>{copy.previewHeading}</span>{value ? <Markdown text={value} /> : <p className="muted">{copy.emptyPreview}</p>}</div>
    <p className="editor-help muted">{copy.markdownHelp}</p>
  </div>;
}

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
