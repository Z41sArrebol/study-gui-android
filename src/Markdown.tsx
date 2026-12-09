import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import MermaidBlock from './MermaidBlock';
import type { Components } from 'react-markdown';
import type { ReactNode } from 'react';

function CodeBlock({ children, className }: { children?: ReactNode; className?: string }) {
  const code = String(children).replace(/\r\n/g, '\n');
  if (className === 'language-mermaid' || code.startsWith('mermaid\n')) {
    return <MermaidBlock code={className === 'language-mermaid' ? code : code.slice(8)}/>;
  }
  return <code className={className}>{children}</code>;
}

export default function Markdown({ content }: { content: string }) {
  const headings: string[] = [];
  return <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={{
    h2: ({ children }) => {
      const text = String(children);
      const index = headings.includes(text) ? headings.indexOf(text) : headings.push(text) - 1;
      return <h2 id={`note-section-${index}`}>{children}</h2>;
    },
    a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
    table: ({ children }) => <div className="note-table"><table>{children}</table></div>,
    code: CodeBlock as Components['code'],
  }}>{content}</ReactMarkdown>;
}
