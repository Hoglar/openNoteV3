import { MarkdownTools } from './MarkdownTools';
import { useSettledText } from './useSettledText';
import { lazy, memo, Suspense, useId, useRef, useState, useSyncExternalStore } from 'react';
import { useContentText } from './contentLanguage';

type MarkdownProps = { text: string; compact?: boolean };

function PlainText({ text, compact }: MarkdownProps) {
  const copy = useContentText();
  return <span style={{ whiteSpace: 'pre-wrap' }}>
    {!compact && <small className="muted">{copy.formatUnavailable}{'\n'}</small>}
    {text}
  </span>;
}

// A failed chunk request must not unmount the editor or discard its text.
const Renderer = lazy(() => import('./MarkdownRenderer').catch(() => ({ default: PlainText })));

export const Markdown = memo(function Markdown(props: MarkdownProps) {
  const copy = useContentText();
  return <Suspense fallback={<span className="muted">{copy.loading}</span>}>
    <Renderer {...props} />
  </Suspense>;
});

// Keep in sync with the editor breakpoint in styles.css, including after rotation.
const narrowEditor = window.matchMedia('(max-width: 760px)');
function watchWidth(update: () => void) {
  narrowEditor.addEventListener('change', update);
  return () => narrowEditor.removeEventListener('change', update);
}

type MarkdownEditorProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  allowSinglePane?: boolean;
};

function LivePreview({ value }: { value: string }) {
  const text = useSettledText(value, 150);
  return <Markdown text={text} />;
}

export function MarkdownEditor({ label, value, onChange, maxLength = 50000, allowSinglePane = false }: MarkdownEditorProps) {
  const copy = useContentText();
  const [preview, setPreview] = useState(false);
  const [splitView, setSplitView] = useState(true);
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const narrow = useSyncExternalStore(watchWidth, () => narrowEditor.matches);
  const showPreview = narrow ? preview : splitView;
  return <div className={`markdown-editor ${preview ? 'show-preview' : ''} ${splitView ? '' : 'source-only'}`}>
    {allowSinglePane && <button className="editor-layout-toggle" type="button"
      aria-expanded={splitView} aria-controls={`${id}-preview`} onClick={() => setSplitView(!splitView)}>
      {splitView ? copy.hidePreview : copy.showPreview}
    </button>}
    <div className="editor-tabs" role="group" aria-label={`${label}: ${copy.view}`}>
      <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)}>{copy.write}</button>
      <button type="button" aria-pressed={preview} onClick={() => setPreview(true)}>{copy.preview}</button>
    </div>
    <div className="editor-source">
      <label htmlFor={id}>{label}</label>
      <MarkdownTools field={field} onChange={onChange} />
      <textarea ref={field} id={id} value={value} onChange={e => onChange(e.target.value)} maxLength={maxLength} rows={10} />
    </div>
    <div className="editor-preview" id={`${id}-preview`}>{showPreview && <>
      <span className="field-label"><span className="preview-source">{label} · </span>{copy.previewHeading}</span>
      {value ? <LivePreview value={value} /> : <p className="muted">{copy.emptyPreview}</p>}
    </>}</div>
  </div>;
}
