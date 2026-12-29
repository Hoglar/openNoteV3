import ReactMarkdown from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

export default function MarkdownRenderer({ text, compact = false }: { text: string; compact?: boolean }) {
  const Wrapper = compact ? 'span' : 'div';
  return <Wrapper className={compact ? 'exercise-summary' : 'markdown'}><ReactMarkdown skipHtml
    disallowedElements={compact ? ['img', 'a', 'input', 'p', 'div', 'pre', 'blockquote', 'ul', 'ol', 'li', 'hr',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'table', 'tr', 'th', 'td', 'thead', 'tbody'] : ['img']} unwrapDisallowed={compact}
    remarkPlugins={compact ? [remarkGfm, remarkMath] : [remarkGfm, remarkMath, remarkBreaks]} rehypePlugins={[[rehypeKatex, { trust: false, maxExpand: 500, maxSize: 10, strict: 'error' }]]}
    components={{ a: ({ children, href }) => <a href={href} rel="noopener noreferrer">{children}</a> }}>{text}</ReactMarkdown></Wrapper>;
}
