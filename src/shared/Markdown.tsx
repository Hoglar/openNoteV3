import { useId, useState } from 'react';
import { useContentText } from './contentLanguage';
import ReactMarkdown from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

export function Markdown({ text, compact = false, lineBreaks = false }: { text: string; compact?: boolean; lineBreaks?: boolean }) {
  const Wrapper = compact ? 'span' : 'div';
  return <Wrapper className={compact ? 'exercise-summary' : 'markdown'}><ReactMarkdown skipHtml
    disallowedElements={compact ? ['img', 'a', 'input', 'p', 'div', 'pre', 'blockquote', 'ul', 'ol', 'li', 'hr',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'table', 'tr', 'th', 'td', 'thead', 'tbody'] : ['img']} unwrapDisallowed={compact}
    remarkPlugins={lineBreaks ? [remarkGfm, remarkMath, remarkBreaks] : [remarkGfm, remarkMath]} rehypePlugins={[[rehypeKatex, { trust: false, maxExpand: 500, maxSize: 10, strict: 'error' }]]}
    components={{ a: ({ children, href }) => <a href={href} rel="noopener noreferrer">{children}</a> }}>{text}</ReactMarkdown></Wrapper>;
}

type MarkdownEditorProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  allowSinglePane?: boolean;
  lineBreaks?: boolean;
};

export function MarkdownEditor({ label, value, onChange, maxLength = 50000, allowSinglePane = false, lineBreaks }: MarkdownEditorProps) {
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
    <div className="editor-preview" id={`${id}-preview`}><span className="field-label"><span className="preview-source">{label} · </span>{copy.previewHeading}</span>{value ? <Markdown lineBreaks={lineBreaks} text={value} /> : <p className="muted">{copy.emptyPreview}</p>}</div>
    <p className="editor-help muted">{copy.markdownHelp}</p>
  </div>;
}
