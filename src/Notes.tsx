import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { ArrowLeft, BookOpen, ChevronRight, List, Search } from 'lucide-react';
import notes from './notes.json';
import { PageHeader } from './Workspace';
import Markdown from './Markdown';
import 'katex/dist/katex.min.css';

type Note = (typeof notes)[number];

function NoteReader({ note }: { note: Note }) {
  const [outline, setOutline] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(true);
  const reader = useRef<HTMLElement>(null);
  const previousScroll = useRef(0);

  useEffect(() => {
    const element = reader.current;
    if (!element) return;
    previousScroll.current = element.scrollTop;
    const onScroll = () => {
      const top = element.scrollTop;
      const delta = top - previousScroll.current;
      if (top <= 12) setHeaderVisible(true);
      else if (delta > 7) setHeaderVisible(false);
      else if (delta < -7) setHeaderVisible(true);
      if (Math.abs(delta) > 7 || top <= 12) previousScroll.current = top;
    };
    element.addEventListener('scroll', onScroll, { passive: true });
    return () => element.removeEventListener('scroll', onScroll);
  }, [note.id]);

  function toggleHeader(event: MouseEvent<HTMLDivElement>) {
    if (window.getSelection()?.toString()) return;
    if ((event.target as HTMLElement).closest('button, a, input, textarea, select, summary, [role="button"], [contenteditable="true"]')) return;
    setHeaderVisible(current => !current);
  }

  return <article className={`note-reader ${headerVisible ? 'header-visible' : 'header-hidden'}`} ref={reader}>
    <header className="note-reader-header">
      <button aria-label="返回笔记列表" onClick={() => { location.hash = 'notes'; }}><ArrowLeft size={19}/></button>
      <span>{note.group}</span>
      <button aria-label="文章目录" aria-expanded={outline} onClick={() => setOutline(!outline)}><List size={19}/></button>
    </header>
    {outline && <nav className="note-outline" aria-label="文章目录"><strong>本文目录</strong>{note.headings.map((heading, index) => <button key={index} onClick={() => { document.getElementById(`note-section-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); setOutline(false); setHeaderVisible(true); }}>{heading}</button>)}</nav>}
    <h1>{note.title}</h1>
    <div className="markdown-body" onClick={toggleHeader}><Markdown content={note.content}/></div>
  </article>;
}

export default function Notes({ noteId = '' }: { noteId?: string }) {
  const selectedId = noteId;
  const selected = notes.find(note => note.id === selectedId);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('全部');
  const groups = ['全部', ...new Set(notes.map(note => note.group))];
  const visible = useMemo(() => notes.filter(note => (group === '全部' || note.group === group) && `${note.title} ${note.content}`.toLowerCase().includes(query.trim().toLowerCase())), [group, query]);
  if (selected) return <NoteReader note={selected}/>;
  return <div className="workspace-page"><PageHeader title="我的笔记" subtitle="17 篇已有笔记，随时翻阅" back="today"/><label className="workspace-search"><Search size={17}/><input placeholder="搜索标题和笔记正文" value={query} onChange={event => setQuery(event.target.value)}/></label><div className="note-groups">{groups.map(item => <button key={item} className={group === item ? 'active' : ''} onClick={() => setGroup(item)}>{item}</button>)}</div><section className="notes-list">{visible.map(note => <button key={note.id} onClick={() => { location.hash = `note/${note.id}`; }}><span className="note-cover"><BookOpen size={23}/></span><span><strong>{note.title}</strong><small>{note.group} · {note.headings.length} 个小节</small></span><ChevronRight size={16}/></button>)}{!visible.length && <div className="workspace-empty">没有找到相关笔记</div>}</section><p className="readonly-note">当前为只读版本，保留正文与章内目录。</p></div>;
}
