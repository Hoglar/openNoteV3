import { useId, useState, type RefObject } from 'react';
import { graphExample } from './graphExample';
import './markdown-tools.css';

const tools = [
  { name: 'Bold', icon: <b>B</b>, before: '**', after: '**', example: 'bold' },
  { name: 'Italic', icon: <i>I</i>, before: '*', after: '*', example: 'italic' },
  { name: 'Heading', icon: 'H₂', before: '## ', after: '', example: 'Heading', block: true },
  { name: 'List', icon: '☷', before: '- ', after: '', example: 'Item', block: true },
  { name: 'Code', icon: '<>', before: '`', after: '`', example: 'code' },
  { name: 'Formula', icon: '∑', before: '$', after: '$', example: 'x^2' },
  { name: 'Graph', icon: <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <path d="M2 2v16h16M3 12C7 -9 10 29 18 4" /></svg>,
    before: '```graph\n', after: '\n```', example: graphExample, block: true },
];

type Props = { field: RefObject<HTMLTextAreaElement | null>; onChange: (text: string) => void };

export function MarkdownTools({ field, onChange }: Props) {
  const [help, setHelp] = useState(false);
  const [tooLong, setTooLong] = useState(false);
  const id = useId();

  function insert(tool: typeof tools[number]) {
    const box = field.current;
    if (!box) return;
    const { selectionStart: start, selectionEnd: end, value } = box;
    const selected = value.slice(start, end);
    let before = tool.before, after = tool.after;
    let content = selected || tool.example;
    if (tool.name === 'List') content = content.replace(/\n(?=.)/g, '\n- ');
    if (tool.block) {
      if (start && value[start - 1] !== '\n') before = '\n' + before;
      if (end < value.length && value[end] !== '\n') after += '\n';
    }
    const inserted = before + content + after;
    const exceeds = value.length - selected.length + inserted.length > box.maxLength;
    setTooLong(exceeds);
    box.focus();
    if (exceeds) return;
    box.setRangeText(inserted, start, end);
    onChange(box.value);
    const from = start + before.length;
    box.setSelectionRange(from, from + content.length);
  }

  return <div className="markdown-tools">
    <div role="group" aria-label="Formatting">
      {tools.map(tool => <button type="button" key={tool.name} title={tool.name} aria-label={tool.name}
        onMouseDown={event => event.preventDefault()} onClick={() => insert(tool)}>{tool.icon}</button>)}
      <button type="button" aria-label="Cheat sheet" title="Cheat sheet" aria-expanded={help}
        aria-controls={id} onClick={() => setHelp(!help)}>?</button>
    </div>
    {tooLong && <span role="alert">This would exceed the character limit. Shorten your text first.</span>}
    {help && <aside id={id} aria-label="Cheat sheet">
      <strong>Markdown</strong>
      <p>Select text to format it, or use a button to insert an example.</p>
      <dl>{tools.slice(0, 5).map(t => <div key={t.name}><dt>{t.name}</dt>
        <dd><code>{t.before}{t.example}{t.after}</code></dd></div>)}</dl>
      <strong>LaTeX</strong>
      <p>Write <code>$x^2$</code> in a sentence. For a separate equation, put $$ on the lines above and below it.</p>
      <pre>{'$$\n\\frac{1}{2} + x^2\n$$'}</pre>
      <strong>Graph</strong>
      <p>Use one function of x per line, up to four. Use * to multiply. Angles are in radians from −2π to 2π.</p>
      <pre>{'```graph\nsin(x)\nsin(x) + sin(3*x)/3\n```'}</pre>
      <p><code>+ - * / ^ ( ) pi e sin cos tan sqrt abs exp ln</code></p>
      <p>Up to 160 characters per function. The first six graphs in each field are plotted.</p>
    </aside>}
  </div>;
}
