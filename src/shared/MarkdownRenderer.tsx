import type { Root, Element } from 'hast';
import { FunctionGraph } from './FunctionGraph';
import ReactMarkdown from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

// Only fenced graph blocks get a figure. Extra blocks stay readable as code.
function graphBlocks() {
  return (root: Root) => {
    let remaining = 6;
    function walk(parent: Root | Element) {
      for (const node of parent.children) {
        if (!remaining) return;
        if (node.type !== 'element') continue;
        if (node.tagName !== 'pre') {
          walk(node);
          continue;
        }
        const code = node.children[0];
        if (code?.type !== 'element' || code.tagName !== 'code' ||
            !Array.isArray(code.properties.className) || !code.properties.className.includes('language-graph')) continue;
        node.tagName = 'figure';
        node.children = code.children;
        remaining--;
      }
    }
    walk(root);
  };
}

export default function MarkdownRenderer({ text, compact = false }: { text: string; compact?: boolean }) {
  const Wrapper = compact ? 'span' : 'div';
  return <Wrapper className={compact ? 'exercise-summary' : 'markdown'}><ReactMarkdown skipHtml
    disallowedElements={compact ? ['img', 'a', 'input', 'p', 'div', 'pre', 'blockquote', 'ul', 'ol', 'li', 'hr',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'table', 'tr', 'th', 'td', 'thead', 'tbody'] : ['img']} unwrapDisallowed={compact}
    remarkPlugins={compact ? [remarkGfm, remarkMath] : [remarkGfm, remarkMath, remarkBreaks]} rehypePlugins={[...(compact ? [] : [graphBlocks]), [rehypeKatex, { trust: false, maxExpand: 500, maxSize: 10, strict: 'error' }]]}
    components={{
      figure: ({ children }) => <FunctionGraph source={String(children ?? '')} />,
      a: ({ children, href }) => <a href={href} rel="noopener noreferrer">{children}</a> }}>{text}</ReactMarkdown></Wrapper>;
}
