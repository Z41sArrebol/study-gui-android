import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import './calendar.css';

type DayState = 'done' | 'partial' | 'open';

const weekdaysShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const weekdaysMini = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const stateLabel: Record<DayState, string> = { done: 'Completed', partial: 'In progress', open: 'Planned' };
const GOO_PAD = 16;

function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function shiftDay(day: string, offset: number) {
  const date = new Date(`${day}T12:00:00`);
  date.setDate(date.getDate() + offset);
  return dateKey(date);
}
function formatMonth(date: Date) {
  return `${monthNames[date.getMonth()]} ${date.getFullYear()}`;
}

function useGooeyIndicator(selector: string, deps: unknown[]) {
  const gridRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const leadRef = useRef<HTMLSpanElement>(null);
  const trailRef = useRef<HTMLSpanElement>(null);
  const mountedRef = useRef(false);
  const syncRef = useRef<(animate: boolean) => void>(() => {});

  syncRef.current = (animate: boolean) => {
    const grid = gridRef.current;
    const layer = layerRef.current;
    const lead = leadRef.current;
    const trail = trailRef.current;
    if (!grid || !layer || !lead || !trail) return;
    const target = grid.querySelector<HTMLElement>(selector);
    if (!target) {
      layer.dataset.visible = 'false';
      return;
    }
    const gridRect = grid.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    if (!gridRect.width || !targetRect.width) return;
    const x = targetRect.left - gridRect.left + targetRect.width / 2 + GOO_PAD;
    const y = targetRect.top - gridRect.top + targetRect.height / 2 + GOO_PAD;
    const wasVisible = layer.dataset.visible === 'true';
    const shouldAnimate = animate && wasVisible;
    layer.dataset.visible = 'true';
    if (!shouldAnimate) {
      lead.style.transition = 'none';
      trail.style.transition = 'none';
      lead.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      trail.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      void lead.offsetWidth;
      lead.style.transition = '';
      trail.style.transition = '';
      return;
    }
    lead.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    trail.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };

  useLayoutEffect(() => {
    syncRef.current(mountedRef.current);
    mountedRef.current = true;
  }, deps);

  useEffect(() => {
    const onResize = () => syncRef.current(false);
    window.addEventListener('resize', onResize);
    let skippedInitial = false;
    const observer = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          if (!skippedInitial) {
            skippedInitial = true;
            return;
          }
          syncRef.current(false);
        })
      : null;
    if (observer && gridRef.current) observer.observe(gridRef.current);
    return () => {
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
  }, []);

  return { gridRef, layerRef, leadRef, trailRef };
}

export default function CalendarDemo() {
  const today = useMemo(() => dateKey(), []);
  const [selected, setSelected] = useState(today);
  const [expanded, setExpanded] = useState(false);
  const [weekStart, setWeekStart] = useState(() => shiftDay(today, -2));
  const [month, setMonth] = useState(today.slice(0, 7));

  const dayStates = useMemo(() => {
    const map = new Map<string, DayState>();
    const samples: Array<[number, DayState]> = [
      [-6, 'done'],
      [-5, 'done'],
      [-3, 'partial'],
      [-2, 'done'],
      [-1, 'done'],
      [0, 'partial'],
      [1, 'open'],
      [3, 'open'],
      [5, 'partial'],
      [8, 'open'],
    ];
    for (const [offset, state] of samples) {
      map.set(shiftDay(today, offset), state);
    }
    return map;
  }, [today]);

  const selectedDate = new Date(`${selected}T12:00:00`);
  const firstDay = new Date(`${month}-01T12:00:00`);
  const daysInMonth = new Date(firstDay.getFullYear(), firstDay.getMonth() + 1, 0).getDate();
  const cellCount = Math.ceil((firstDay.getDay() + daysInMonth) / 7) * 7;
  const monthCells = Array.from({ length: cellCount }, (_, index) => shiftDay(`${month}-01`, index - firstDay.getDay()));
  const weekDays = Array.from({ length: 7 }, (_, index) => shiftDay(weekStart, index));

  const weekGoo = useGooeyIndicator('.day.selected b', [selected, weekStart, expanded]);
  const monthGoo = useGooeyIndicator('.month-day.selected > span', [selected, month, expanded]);

  useEffect(() => {
    setWeekStart(current => (selected < current || selected > shiftDay(current, 6) ? shiftDay(selected, -2) : current));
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
    setSelected(date);
    setMonth(date.slice(0, 7));
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', padding: '56px 0 24px' }}>
      <section
        className={`week-section date-picker ${expanded ? 'is-expanded' : ''}`}
        aria-label="Select date"
        onKeyDown={event => { if (event.key === 'Escape') setExpanded(false); }}
      >
        <svg className="calendar-goo-svg" aria-hidden="true">
          <defs>
            <filter id="calendar-gooey" x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB">
              <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="blur"/>
              <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9" result="goo"/>
            </filter>
          </defs>
        </svg>

        <div className="week-heading">
          <button
            className="date-title"
            aria-label={expanded ? 'Collapse month view' : 'Expand month view'}
            aria-expanded={expanded}
            aria-controls="demo-month-calendar"
            onClick={toggleCalendar}
          >
            {formatMonth(selectedDate)} <ChevronDown size={13}/>
          </button>
          {!expanded && (
            <div className="week-arrows">
              <button aria-label="Previous week" onClick={() => setWeekStart(current => shiftDay(current, -7))}><ChevronLeft size={15}/></button>
              <button aria-label="Next week" onClick={() => setWeekStart(current => shiftDay(current, 7))}><ChevronRight size={15}/></button>
            </div>
          )}
          {expanded && <button className="calendar-return" onClick={() => selectDate(today)}>Today</button>}
        </div>

        <div className="week-collapse" {...(expanded ? { inert: '' } : {})} aria-hidden={expanded}>
          <div>
            <div ref={weekGoo.gridRef} className="week-strip">
              <div ref={weekGoo.layerRef} className="calendar-goo-layer" aria-hidden="true">
                <span ref={weekGoo.trailRef} className="goo-drop goo-drop-trail"/>
                <span ref={weekGoo.leadRef} className="goo-drop goo-drop-lead"/>
              </div>
              {weekDays.map(day => {
                const date = new Date(`${day}T12:00:00`);
                const state = dayStates.get(day);
                return (
                  <button
                    key={day}
                    aria-label={`${day}${state ? `, ${stateLabel[state]}` : ''}`}
                    aria-pressed={day === selected}
                    className={`day ${day === selected ? 'selected' : ''}`}
                    onClick={() => selectDate(day)}
                  >
                    <span>{weekdaysShort[date.getDay()]}</span>
                    <b>{date.getDate()}{state && <i className={`state-${state}`} aria-hidden="true"/>}</b>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="calendar-reveal" id="demo-month-calendar" {...(!expanded ? { inert: '' } : {})} aria-hidden={!expanded}>
          <div className="calendar-clip">
            <div className="month-card">
              <header className="month-header">
                <h2>{formatMonth(firstDay)}</h2>
                <div className="month-arrows">
                  <button aria-label="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={17}/></button>
                  <button aria-label="Next month" onClick={() => moveMonth(1)}><ChevronRight size={17}/></button>
                </div>
              </header>
              <div className="month-weekdays" aria-hidden="true">
                {weekdaysMini.map((day, index) => <span key={index}>{day}</span>)}
              </div>
              <div ref={monthGoo.gridRef} className="month-grid" role="group" aria-label={formatMonth(firstDay)}>
                <div ref={monthGoo.layerRef} className="calendar-goo-layer" aria-hidden="true">
                  <span ref={monthGoo.trailRef} className="goo-drop goo-drop-trail"/>
                  <span ref={monthGoo.leadRef} className="goo-drop goo-drop-lead"/>
                </div>
                {monthCells.map(day => {
                  const outside = day.slice(0, 7) !== month;
                  const state = dayStates.get(day);
                  return (
                    <button
                      key={day}
                      aria-label={`${day}${state ? `, ${stateLabel[state]}` : ''}`}
                      aria-pressed={day === selected}
                      aria-current={day === today ? 'date' : undefined}
                      className={`month-day ${outside ? 'outside' : ''} ${day === selected ? 'selected' : ''} ${day === today ? 'today' : ''}`}
                      onClick={() => selectDate(day)}
                    >
                      <span>{Number(day.slice(-2))}</span>
                      {state && <i className={`state-${state}`} aria-hidden="true"/>}
                    </button>
                  );
                })}
              </div>
              <button className="calendar-collapse" aria-label="Collapse month calendar" onClick={() => setExpanded(false)}>
                <span/><ChevronDown size={15}/>
              </button>
            </div>
          </div>
        </div>
      </section>

      <p style={{ textAlign: 'center', fontSize: 13, color: '#6b7280', margin: '8px 0 0', fontVariantNumeric: 'tabular-nums' }}>
        Selected · {selected}
      </p>
    </div>
  );
}
