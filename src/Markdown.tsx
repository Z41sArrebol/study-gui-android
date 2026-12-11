import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { remarkNoteAnchors, extractNoteSections } from './noteAnchors';
import MermaidBlock from './MermaidBlock';
import type { Components } from 'react-markdown';
import { memo, type ReactNode } from 'react';

export { extractNoteSections };

function CodeBlock({ children, className }: { children?: ReactNode; className?: string }) {
  const code = String(children).replace(/\r\n/g, '\n');
  if (className === 'language-mermaid' || code.startsWith('mermaid\n')) {
    return <MermaidBlock code={className === 'language-mermaid' ? code : code.slice(8)}/>;
  }
  return <code className={className}>{children}</code>;
}

function MarkdownView({ content }: { content: string }) {
  return <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath, remarkNoteAnchors]} rehypePlugins={[rehypeKatex]} components={{
    a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
    table: ({ children }) => <div className="note-table"><table>{children}</table></div>,
    code: CodeBlock as Components['code'],
  }}>{content}</ReactMarkdown>;
}

export default memo(MarkdownView);
