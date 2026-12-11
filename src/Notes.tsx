import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { ArrowLeft, BookOpen, ChevronRight, List, Search, Settings2 } from 'lucide-react';
import notes from './notes.json';
import { PageHeader, registerOverlayCloser } from './Workspace';
import Markdown, { extractNoteSections } from './Markdown';
import 'katex/dist/katex.min.css';

type Note = (typeof notes)[number];
declare global {
  interface Window {
    StudySystemBar?: { setDarkIcons: (darkIcons: boolean) => void };
  }
}

type ReaderPrefs = { fontSize: 'small' | 'medium' | 'large'; theme: 'system' | 'light' | 'dark' };
const readerPrefsKey = 'study-mobile:reader-prefs:v1';
const noteScrollKey = 'study-mobile:note-scroll:v1';
const fontSizeNames: Record<ReaderPrefs['fontSize'], string> = { small: '小', medium: '中', large: '大' };
const themeNames: Record<ReaderPrefs['theme'], string> = { system: '跟随系统', light: '浅色', dark: '深色' };

function readPrefs(): ReaderPrefs {
  try {
    const saved = JSON.parse(localStorage.getItem(readerPrefsKey) || '{}') as Partial<ReaderPrefs>;
    return {
      fontSize: saved.fontSize === 'small' || saved.fontSize === 'large' ? saved.fontSize : 'medium',
      theme: saved.theme === 'light' || saved.theme === 'dark' ? saved.theme : 'system',
    };
  } catch {
    return { fontSize: 'medium', theme: 'system' };
  }
}

function saveScrollTop(noteId: string, top: number) {
  try {
    const map = JSON.parse(localStorage.getItem(noteScrollKey) || '{}') as Record<string, number>;
    map[noteId] = Math.round(top);
    localStorage.setItem(noteScrollKey, JSON.stringify(map));
  } catch {
    // 阅读位置只是便利信息，写入失败不打断阅读。
  }
}

function NoteReader({ note }: { note: Note }) {
  const [outline, setOutline] = useState(false);
  const [settings, setSettings] = useState(false);
  const [prefs, setPrefs] = useState<ReaderPrefs>(readPrefs);
  const [headerVisible, setHeaderVisible] = useState(true);
  const [dark, setDark] = useState(false);
  const reader = useRef<HTMLElement>(null);
  const progressBar = useRef<HTMLSpanElement>(null);
  const previousScroll = useRef(0);
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSave = useRef(0);
  const sections = useMemo(() => extractNoteSections(note.content), [note.content]);

  useEffect(() => {
    try {
      localStorage.setItem(readerPrefsKey, JSON.stringify(prefs));
    } catch {
      // 偏好仅影响阅读体验，存储失败不阻塞阅读。
    }
  }, [prefs]);

  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const value = prefs.theme === 'dark' || (prefs.theme === 'system' && system.matches);
      setDark(value);
      document.documentElement.dataset.readerTheme = value ? 'dark' : 'light';
      window.StudySystemBar?.setDarkIcons(!value);
    };
    apply();
    system.addEventListener('change', apply);
    return () => {
      system.removeEventListener('change', apply);
      delete document.documentElement.dataset.readerTheme;
      window.StudySystemBar?.setDarkIcons(true);
    };
  }, [prefs.theme]);

  // 笔记目录属于浮层，打开时登记到返回键关闭栈。
  useEffect(() => {
    if (!outline) return;
    const unregister = registerOverlayCloser(() => setOutline(false));
    return unregister;
  }, [outline]);

  useEffect(() => {
    if (!settings) return;
    const unregister = registerOverlayCloser(() => setSettings(false));
    return unregister;
  }, [settings]);

  useEffect(() => {
    const element = reader.current;
    if (!element) return;
    // 正文渲染后恢复上次的阅读位置并限幅。
    try {
      const saved = JSON.parse(localStorage.getItem(noteScrollKey) || '{}') as Record<string, number>;
      const target = Math.max(0, Math.min(saved[note.id] ?? 0, element.scrollHeight - element.clientHeight));
      if (target > 0) element.scrollTo({ top: target, behavior: 'instant' });
      previousScroll.current = element.scrollTop;
    } catch { /* 忽略损坏的阅读位置 */ }
    const onScroll = () => {
      const top = element.scrollTop;
      const delta = top - previousScroll.current;
      if (top <= 12) setHeaderVisible(true);
      else if (delta > 7) setHeaderVisible(false);
      else if (delta < -7) setHeaderVisible(true);
      if (Math.abs(delta) > 7 || top <= 12) previousScroll.current = top;
      const max = element.scrollHeight - element.clientHeight;
      // 直接改进度条 transform，滚动期间不重渲染 Markdown 正文。
      if (progressBar.current) progressBar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, top / max) : 0})`;
      const now = Date.now();
      if (now - lastSave.current > 1000) {
        lastSave.current = now;
        saveScrollTop(note.id, top);
      }
      if (scrollTimer.current) clearTimeout(scrollTimer.current);
      scrollTimer.current = setTimeout(() => saveScrollTop(note.id, element.scrollTop), 250);
    };
    element.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      element.removeEventListener('scroll', onScroll);
      // 卸载时先落盘当前位置，再取消待执行的防抖保存。
      saveScrollTop(note.id, element.scrollTop);
      if (scrollTimer.current) clearTimeout(scrollTimer.current);
      scrollTimer.current = null;
    };
  }, [note.id]);

  function toggleHeader(event: MouseEvent<HTMLDivElement>) {
    if (window.getSelection()?.toString()) return;
    if ((event.target as HTMLElement).closest('button, a, input, textarea, select, summary, [role="button"], [contenteditable="true"]')) return;
    setHeaderVisible(current => !current);
  }

  return <article className={`note-reader ${headerVisible ? 'header-visible' : 'header-hidden'}`} ref={reader} data-reader-theme={dark ? 'dark' : 'light'} data-font-size={prefs.fontSize}>
    <div className="note-reading-progress" aria-hidden="true"><i ref={progressBar}/></div>
    <header className="note-reader-header">
      <button aria-label="返回笔记列表" onClick={() => { location.hash = 'notes'; }}><ArrowLeft size={19}/></button>
      <span>{note.group}</span>
      <button aria-label="阅读设置" aria-expanded={settings} onClick={() => setSettings(!settings)}><Settings2 size={18}/></button>
      <button aria-label="文章目录" aria-expanded={outline} onClick={() => setOutline(!outline)}><List size={19}/></button>
    </header>
    {settings && <div className="note-reader-settings">
      <div role="group" aria-label="正文字号">{(Object.keys(fontSizeNames) as ReaderPrefs['fontSize'][]).map(size => <button key={size} className={prefs.fontSize === size ? 'active' : ''} aria-pressed={prefs.fontSize === size} onClick={() => setPrefs({ ...prefs, fontSize: size })}>{fontSizeNames[size]}</button>)}</div>
      <div role="group" aria-label="阅读页外观">{(Object.keys(themeNames) as ReaderPrefs['theme'][]).map(theme => <button key={theme} className={prefs.theme === theme ? 'active' : ''} aria-pressed={prefs.theme === theme} onClick={() => setPrefs({ ...prefs, theme })}>{themeNames[theme]}</button>)}</div>
    </div>}
    {outline && <nav className="note-outline" aria-label="文章目录"><strong>本文目录</strong>{sections.map(section => <button key={section.id} onClick={() => { document.getElementById(section.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); setOutline(false); setHeaderVisible(true); }}>{section.text}</button>)}</nav>}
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
  const sectionCounts = useMemo(() => new Map(notes.map(note => [note.id, extractNoteSections(note.content).length])), []);
  const visible = useMemo(() => notes.filter(note => (group === '全部' || note.group === group) && `${note.title} ${note.content}`.toLowerCase().includes(query.trim().toLowerCase())), [group, query]);
  if (selected) return <NoteReader note={selected}/>;
  return <div className="workspace-page"><PageHeader title="我的笔记" subtitle={`${notes.length} 篇已有笔记，随时翻阅`} back="today"/><label className="workspace-search"><Search size={17}/><input placeholder="搜索标题和笔记正文" value={query} onChange={event => setQuery(event.target.value)}/></label><div className="note-groups">{groups.map(item => <button key={item} className={group === item ? 'active' : ''} onClick={() => setGroup(item)}>{item}</button>)}</div><section className="notes-list">{visible.map(note => <button key={note.id} onClick={() => { location.hash = `note/${note.id}`; }}><span className="note-cover"><BookOpen size={23}/></span><span><strong>{note.title}</strong><small>{note.group} · {sectionCounts.get(note.id)} 个小节</small></span><ChevronRight size={16}/></button>)}{!visible.length && <div className="workspace-empty">没有找到相关笔记</div>}</section><p className="readonly-note">当前为只读版本，保留正文与章内目录。</p></div>;
}
