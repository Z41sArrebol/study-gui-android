import { useEffect, useId, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { dateKey, shiftDate } from './data';
import { registerOverlayCloser } from './Workspace';
import './date-pickers.css';

const weekdays = ['日', '一', '二', '三', '四', '五', '六'];

function dateAt(day: string) {
  return new Date(`${day}T12:00:00`);
}
function monthAt(month: string) {
  return new Date(`${month}-01T12:00:00`);
}
function moveMonth(month: string, offset: number) {
  const date = monthAt(month);
  date.setMonth(date.getMonth() + offset);
  return dateKey(date).slice(0, 7);
}
function monthCells(month: string) {
  const first = monthAt(month);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const count = Math.ceil((first.getDay() + days) / 7) * 7;
  return Array.from({ length: count }, (_, index) => shiftDate(`${month}-01`, index - first.getDay()));
}
function monthLabel(month: string) {
  const [year, number] = month.split('-');
  return `${year} 年 ${Number(number)} 月`;
}
function displayDate(day: string) {
  return day.replaceAll('-', '/');
}

function MonthHeader({ month, onMove }: { month: string; onMove: (offset: number) => void }) {
  return (
    <header className="glass-date-header">
      <button type="button" aria-label="上个月" onClick={() => onMove(-1)}>
        <ChevronLeft size={17} />
      </button>
      <strong>{monthLabel(month)}</strong>
      <button type="button" aria-label="下个月" onClick={() => onMove(1)}>
        <ChevronRight size={17} />
      </button>
    </header>
  );
}

function DayGrid({
  month,
  selected,
  range,
  onSelect,
}: {
  month: string;
  selected?: string;
  range?: { from: string; to: string } | null;
  onSelect: (day: string) => void;
}) {
  const today = dateKey();
  return (
    <>
      <div className="glass-date-weekdays" aria-hidden="true">
        {weekdays.map(day => <span key={day}>{day}</span>)}
      </div>
      <div className="glass-date-grid">
        {monthCells(month).map(day => {
          const outside = day.slice(0, 7) !== month;
          const isSelected = day === selected;
          const isStart = range?.from === day;
          const isEnd = range?.to === day;
          const inRange = Boolean(range && day >= range.from && day <= range.to);
          const classes = [
            'glass-date-day',
            outside ? 'is-outside' : '',
            isSelected ? 'is-selected' : '',
            isStart ? 'is-start' : '',
            isEnd ? 'is-end' : '',
            inRange ? 'is-in-range' : '',
            range?.from === range?.to && isStart ? 'is-single' : '',
            day === today ? 'is-today' : '',
          ].filter(Boolean).join(' ');
          const date = dateAt(day);
          return (
            <button
              type="button"
              key={day}
              className={classes}
              aria-label={`${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`}
              aria-pressed={isSelected || isStart || isEnd}
              aria-current={day === today ? 'date' : undefined}
              onClick={() => onSelect(day)}
            >
              <span>{date.getDate()}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

export function MonthPicker({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(Number(month.slice(0, 4)));
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    return registerOverlayCloser(() => setOpen(false));
  }, [open]);

  useEffect(() => {
    setYear(Number(month.slice(0, 4)));
  }, [month]);

  function shift(offset: number) {
    onChange(moveMonth(month, offset));
  }
  function choose(number: number, selectedYear = year) {
    onChange(`${selectedYear}-${String(number).padStart(2, '0')}`);
    setOpen(false);
  }

  return (
    <div className={`glass-month-picker ${open ? 'is-open' : ''}`} onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}>
      <div className="glass-month-control">
        <button type="button" aria-label="上月" onClick={() => shift(-1)}>
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          className="glass-month-trigger"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(current => !current)}
        >
          <span>{monthLabel(month)}</span>
          <CalendarDays size={15} />
        </button>
        <button type="button" aria-label="下月" onClick={() => shift(1)}>
          <ChevronRight size={16} />
        </button>
      </div>
      <div className="glass-month-reveal" id={panelId} aria-hidden={!open} {...(!open ? { inert: '' } : {})}>
        <div className="glass-month-clip">
          <div className="glass-month-card">
            <header className="glass-year-header">
              <button type="button" aria-label="上一年" onClick={() => setYear(value => value - 1)}>
                <ChevronLeft size={17} />
              </button>
              <strong>{year}</strong>
              <button type="button" aria-label="下一年" onClick={() => setYear(value => value + 1)}>
                <ChevronRight size={17} />
              </button>
            </header>
            <div className="glass-month-grid">
              {Array.from({ length: 12 }, (_, index) => index + 1).map(number => (
                <button
                  type="button"
                  key={number}
                  className={year === Number(month.slice(0, 4)) && number === Number(month.slice(5, 7)) ? 'is-selected' : ''}
                  tabIndex={open ? 0 : -1}
                  onClick={() => choose(number)}
                >
                  {number} 月
                </button>
              ))}
            </div>
            <footer className="glass-date-footer">
              <button type="button" tabIndex={open ? 0 : -1} onClick={() => choose(Number(dateKey().slice(5, 7)), Number(dateKey().slice(0, 4)))}>本月</button>
              <button type="button" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>完成</button>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FloatingDatePicker({
  value,
  onChange,
  portalRoot,
}: {
  value: string;
  onChange: (date: string) => void;
  portalRoot?: HTMLElement | null;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(value.slice(0, 7));

  useEffect(() => {
    setMonth(value.slice(0, 7));
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const unregister = registerOverlayCloser(() => setOpen(false));
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', close);
    return () => { unregister(); window.removeEventListener('keydown', close); };
  }, [open]);

  const layer = open ? (
    <div className="glass-date-float-layer" onMouseDown={() => setOpen(false)}>
      <div
        className="glass-date-float-card"
        role="dialog"
        aria-modal="true"
        aria-label="选择日期"
        onMouseDown={(event: MouseEvent) => event.stopPropagation()}
      >
        <div className="glass-date-float-title">
          <span>选择日期</span>
          <button type="button" aria-label="关闭日历" onClick={() => setOpen(false)}>
            <X size={16} />
          </button>
        </div>
        <MonthHeader month={month} onMove={offset => setMonth(moveMonth(month, offset))} />
        <DayGrid
          month={month}
          selected={value}
          onSelect={day => {
            onChange(day);
            setOpen(false);
          }}
        />
        <footer className="glass-date-footer">
          <button type="button" onClick={() => { onChange(dateKey()); setOpen(false); }}>今天</button>
          <button type="button" onClick={() => setOpen(false)}>完成</button>
        </footer>
      </div>
    </div>
  ) : null;

  return (
    <div className="glass-date-field">
      <button
        type="button"
        className="glass-date-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(current => !current)}
      >
        <span>{displayDate(value)}</span>
        <CalendarDays size={17} />
      </button>
      {layer && (portalRoot ? createPortal(layer, portalRoot) : layer)}
    </div>
  );
}

export function DateRangePicker({
  from,
  to,
  onChange,
  resetRange,
}: {
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
  resetRange: { from: string; to: string };
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(from.slice(0, 7));
  const [draft, setDraft] = useState<{ from: string; to: string } | null>({ from, to });
  const [anchor, setAnchor] = useState<string | null>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    return registerOverlayCloser(() => setOpen(false));
  }, [open]);

  useEffect(() => {
    if (!open) setMonth(from.slice(0, 7));
  }, [from, open]);

  function show() {
    setDraft({ from, to });
    setAnchor(null);
    setMonth(from.slice(0, 7));
    setOpen(true);
  }
  function select(day: string) {
    if (!anchor) {
      const single = { from: day, to: day };
      setDraft(single);
      setAnchor(day);
      onChange(single);
      return;
    }
    const next = day < anchor ? { from: day, to: anchor } : { from: anchor, to: day };
    setDraft(next);
    setAnchor(null);
    onChange(next);
  }
  function reselect() {
    setDraft(null);
    setAnchor(null);
  }
  function reset() {
    setDraft(resetRange);
    setAnchor(null);
    setMonth(resetRange.from.slice(0, 7));
    onChange(resetRange);
  }

  const hint = anchor
    ? `已选 ${displayDate(anchor)}，再点一天作为结束日期；直接完成就是单日区间`
    : draft
      ? `${displayDate(draft.from)} 至 ${displayDate(draft.to)}`
      : '请选择开始日期';

  return (
    <div className={`glass-range-picker ${open ? 'is-open' : ''}`} onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}>
      <div className="glass-range-fields">
        <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => (open ? setOpen(false) : show())}>
          <small>开始日期</small>
          <strong>{displayDate(from)}</strong>
        </button>
        <span aria-hidden="true">至</span>
        <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => (open ? setOpen(false) : show())}>
          <small>结束日期</small>
          <strong>{displayDate(to)}</strong>
        </button>
      </div>
      <div className="glass-range-reveal" id={panelId} aria-hidden={!open} {...(!open ? { inert: '' } : {})}>
        <div className="glass-range-clip">
          <div className="glass-range-card">
            <MonthHeader month={month} onMove={offset => setMonth(moveMonth(month, offset))} />
            <DayGrid month={month} range={draft} onSelect={select} />
            <p className="glass-range-hint">{hint}</p>
            <footer className="glass-date-footer">
              <button type="button" tabIndex={open ? 0 : -1} onClick={reselect}>重选</button>
              <button type="button" tabIndex={open ? 0 : -1} onClick={reset}>重置</button>
              <button type="button" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>完成</button>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
