import { useEffect, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import './calendar.css';

type Props = {
  selected: string;
  today: string;
  dayStates: Map<string, 'done' | 'partial' | 'open'>;
  onSelect: (date: string) => void;
};
const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
const stateLabel = { done: '全部完成', partial: '部分完成', open: '有未完成事项' };

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function shiftDay(day: string, offset: number) {
  const date = new Date(`${day}T12:00:00`);
  date.setDate(date.getDate() + offset);
  return dateKey(date);
}

export default function Calendar({ selected, today, dayStates, onSelect }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [weekStart, setWeekStart] = useState(() => shiftDay(selected, -2));
  const [month, setMonth] = useState(selected.slice(0, 7));
  const selectedDate = new Date(`${selected}T12:00:00`);
  const firstDay = new Date(`${month}-01T12:00:00`);
  const daysInMonth = new Date(firstDay.getFullYear(), firstDay.getMonth() + 1, 0).getDate();
  const cellCount = Math.ceil((firstDay.getDay() + daysInMonth) / 7) * 7;
  const monthCells = Array.from({ length: cellCount }, (_, index) => shiftDay(`${month}-01`, index - firstDay.getDay()));
  const weekDays = Array.from({ length: 7 }, (_, index) => shiftDay(weekStart, index));
  useEffect(() => {
    // 当前七天内只移动选中态；只有选中日期落到可见范围外时，才把日期条移到它附近。
    setWeekStart(current => selected < current || selected > shiftDay(current, 6) ? shiftDay(selected, -2) : current);
    setMonth(selected.slice(0, 7));
  }, [selected]);

  function toggleCalendar() {
    if (!expanded) setMonth(selected.slice(0, 7));
    setExpanded(!expanded);
  }
  function moveMonth(offset: number) {
    setMonth(dateKey(new Date(firstDay.getFullYear(), firstDay.getMonth() + offset, 1, 12)).slice(0, 7));
  }
  function selectDate(date: string) {
    onSelect(date);
    setMonth(date.slice(0, 7));
  }

  return <section className={`week-section date-picker ${expanded ? 'is-expanded' : ''}`} aria-label="选择日期" onKeyDown={event => { if (event.key === 'Escape') setExpanded(false); }}>
    <div className="week-heading">
      <button className="date-title" aria-label={expanded ? '收起月历' : '展开月历'} aria-expanded={expanded} aria-controls="month-calendar" onClick={toggleCalendar}>{selectedDate.getFullYear()} 年 {selectedDate.getMonth() + 1} 月 <ChevronDown size={13}/></button>
      {!expanded && <div className="week-arrows"><button aria-label="前七天" onClick={() => setWeekStart(shiftDay(weekStart, -7))}><ChevronLeft size={15}/></button><button aria-label="后七天" onClick={() => setWeekStart(shiftDay(weekStart, 7))}><ChevronRight size={15}/></button></div>}
      {expanded && <button className="calendar-return" onClick={() => selectDate(today)}>今天</button>}
    </div>
    <div className="week-collapse" {...(expanded ? { inert: '' } : {})} aria-hidden={expanded}>
      <div><div className="week-strip">{weekDays.map(day => {
        const date = new Date(`${day}T12:00:00`);
        const state = dayStates.get(day);
        return <button key={day} aria-label={`${date.getMonth() + 1}月${date.getDate()}日${state ? '，' + stateLabel[state] : ''}`} aria-pressed={day === selected} className={`day ${day === selected ? 'selected' : ''}`} onClick={() => selectDate(day)}><span>周{weekdays[date.getDay()]}</span><b>{date.getDate()}{state && <i className={`state-${state}`} aria-hidden="true"/>}</b></button>;
      })}</div></div>
    </div>
    <div className="calendar-reveal" id="month-calendar" {...(!expanded ? { inert: '' } : {})} aria-hidden={!expanded}>
      <div className="calendar-clip"><div className="month-card">
        <header className="month-header"><h2>{firstDay.getFullYear()} 年 {firstDay.getMonth() + 1} 月</h2><div className="month-arrows"><button aria-label="上个月" onClick={() => moveMonth(-1)}><ChevronLeft size={17}/></button><button aria-label="下个月" onClick={() => moveMonth(1)}><ChevronRight size={17}/></button></div></header>
        <div className="month-weekdays" aria-hidden="true">{weekdays.map(day => <span key={day}>{day}</span>)}</div>
        <div className="month-grid" role="group" aria-label={`${firstDay.getFullYear()}年${firstDay.getMonth() + 1}月`}>
          {monthCells.map(day => {
            const outside = day.slice(0, 7) !== month;
            const state = dayStates.get(day);
            return <button key={day} aria-label={`${day}${state ? '，' + stateLabel[state] : ''}`} aria-pressed={day === selected} aria-current={day === today ? 'date' : undefined} className={`month-day ${outside ? 'outside' : ''} ${day === selected ? 'selected' : ''} ${day === today ? 'today' : ''}`} onClick={() => selectDate(day)}><span>{Number(day.slice(-2))}</span>{state && <i className={`state-${state}`} aria-hidden="true"/>}</button>;
          })}
        </div>
        <button className="calendar-collapse" aria-label="收起月历卡片" onClick={() => setExpanded(false)}><span/><ChevronDown size={15}/></button>
      </div></div>
    </div>
  </section>;
}
