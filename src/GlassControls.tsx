import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Clock3, X } from 'lucide-react';
import { registerOverlayCloser } from './Workspace';
import './glass-controls.css';

type Option = { value: string; label: string };

export function GlassSelect({ value, options, onChange, label, className = '' }: {
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  label: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const unregister = registerOverlayCloser(() => setOpen(false));
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => { unregister(); document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape); };
  }, [open]);
  return <div className={`glass-select ${open ? 'is-open' : ''} ${className}`} ref={root}>
    <button type="button" aria-label={label} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}><span>{options.find(option => option.value === value)?.label ?? value}</span><ChevronDown size={15}/></button>
    {open && <div className="glass-select-menu" role="listbox" aria-label={label}>{options.map(option => <button type="button" role="option" aria-selected={option.value === value} key={option.value} onClick={() => { onChange(option.value); setOpen(false); }}>{option.label}{option.value === value && <Check size={15}/>}</button>)}</div>}
  </div>;
}

const hours = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0'));
const minutes = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'));

function Reel({ values, selected, onSelect, label }: { values: string[]; selected: string; onSelect: (value: string) => void; label: string }) {
  const list = useRef<HTMLDivElement>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragging = useRef(false);
  const selection = useRef({ selected, onSelect });
  selection.current = { selected, onSelect };

  useEffect(() => {
    const index = values.indexOf(selected);
    if (!dragging.current && list.current && index >= 0 && Math.abs(list.current.scrollTop - index * 40) > 1) {
      list.current.scrollTo({ top: index * 40, behavior: 'instant' });
    }
  }, [selected, values]);
  useEffect(() => () => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
  }, []);

  function settle() {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      if (!list.current || dragging.current) return;
      const index = Math.max(0, Math.min(values.length - 1, Math.round(list.current.scrollTop / 40)));
      list.current.scrollTo({ top: index * 40, behavior: 'smooth' });
      if (values[index] !== selection.current.selected) selection.current.onSelect(values[index]);
    }, 120);
  }

  function stopDragging() {
    dragging.current = false;
    settle();
  }

  return <div
    className="time-reel"
    aria-label={label}
    ref={list}
    onScroll={settle}
    onPointerDown={() => {
      dragging.current = true;
      if (settleTimer.current) clearTimeout(settleTimer.current);
    }}
    onPointerUp={stopDragging}
    onPointerCancel={stopDragging}
  >{values.map(value => <button
    type="button"
    tabIndex={-1}
    className={selected === value ? 'selected' : ''}
    aria-pressed={selected === value}
    key={value}
    onClick={() => {
      dragging.current = false;
      if (settleTimer.current) clearTimeout(settleTimer.current);
      onSelect(value);
    }}
  >{value}</button>)}</div>;
}

export function GlassTimePicker({ value, onChange, portalRoot }: { value: string; onChange: (time: string) => void; portalRoot?: HTMLElement | null }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value || '09:00');
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (open && !portalRoot) dialog.current?.showModal(); }, [open, portalRoot]);
  useEffect(() => {
    if (!open) return;
    return registerOverlayCloser(() => setOpen(false));
  }, [open]);
  function show() { setDraft(value || '09:00'); setOpen(true); }
  const picker = <div className="glass-time-card" role="dialog" aria-modal="true" aria-label="选择具体时间">
    <header><span><Clock3 size={17}/>选择时间</span><button type="button" aria-label="关闭时间选择" onClick={() => setOpen(false)}><X size={17}/></button></header>
    <div className="time-reels"><Reel values={hours} selected={draft.slice(0, 2)} label="小时" onSelect={hour => setDraft(`${hour}:${draft.slice(3)}`)}/><b>:</b><Reel values={minutes} selected={draft.slice(3)} label="分钟" onSelect={minute => setDraft(`${draft.slice(0, 2)}:${minute}`)}/></div>
    <footer><button type="button" onClick={() => { onChange(''); setOpen(false); }}>清除</button><button type="button" onClick={() => { onChange(draft); setOpen(false); }}>完成</button></footer>
  </div>;
  return <div className="glass-time-field"><button type="button" className="glass-time-trigger" aria-label="具体时间" aria-expanded={open} onClick={show}>{value || <span className="time-placeholder">选择时间</span>}<ChevronDown size={15}/></button>
    {open && (portalRoot ? createPortal(<div className="glass-time-layer" onClick={event => { if (event.target === event.currentTarget) setOpen(false); }}>{picker}</div>, portalRoot) : <dialog ref={dialog} className="glass-time-dialog" onCancel={() => setOpen(false)} onClose={() => setOpen(false)} onClick={event => { if (event.target === dialog.current) setOpen(false); }}>{picker}</dialog>)}
  </div>;
}
