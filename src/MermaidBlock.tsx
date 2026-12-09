import { useEffect, useRef, useState } from 'react';

export default function MermaidBlock({ code }: { code: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    const id = `mobile-mermaid-${crypto.randomUUID()}`;
    void import('mermaid').then(({ default: mermaid }) => {
      mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral' });
      return mermaid.render(id, code);
    }).then(({ svg }) => {
      if (active && container.current) container.current.innerHTML = svg;
    }).catch(error => { console.error('Mermaid render failed', error); if (active) setFailed(true); });
    return () => { active = false; };
  }, [code]);
  return <div className="mermaid-block" ref={container}>{failed ? <pre>{code}</pre> : <span>正在绘制章节导图…</span>}</div>;
}
