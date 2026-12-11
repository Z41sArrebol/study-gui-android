import { useMemo, useState } from 'react';
import { BookOpen, Check, ChevronLeft, ChevronRight, CircleCheck, Code2, FileText, RotateCcw, Search } from 'lucide-react';
import { dateKey, getHistoryEvents, type HistoryEvent } from './data';
import { go, MainNav } from './Workspace';

type Range = 'week' | 'month' | 'all';
const rangeNames: Record<Range, string> = { week: '近七天', month: '本月', all: '全部' };
const kindNames = { task: '事项', course: '看课', review: '复习', daily: '每日一题', problem: 'C 题单', note: '备注' };

function shiftMonth(month: string, offset: number) {
  const date = new Date(`${month}-01T12:00:00`);
  date.setMonth(date.getMonth() + offset);
  return dateKey(date).slice(0, 7);
}
function monthLabel(month: string) {
  const [year, number] = month.split('-');
  return `${year} 年 ${Number(number)} 月`;
}
function duration(seconds: number) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} 分钟`;
  return `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分钟`;
}

export default function Review() {
  const [range, setRange] = useState<Range>('week');
  const [month, setMonth] = useState(dateKey().slice(0, 7));
  const [kind, setKind] = useState<'all' | HistoryEvent['kind']>('all');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(50);
  const events = useMemo(getHistoryEvents, []);
  const today = dateKey();
  const weekStart = new Date(`${today}T12:00:00`);
  weekStart.setDate(weekStart.getDate() - 6);
  const from = range === 'week' ? dateKey(weekStart) : range === 'month' ? `${month}-01` : '';
  const to = range === 'month' ? `${month}-31` : today;
  const periodEvents = events.filter(event => (!from || event.date >= from) && event.date <= to);
  const completedEvents = periodEvents.filter(event => event.kind !== 'task' || event.completed);
  const taskEvents = periodEvents.filter(event => event.kind === 'task');
  const taskRate = taskEvents.length ? Math.round(taskEvents.filter(event => event.completed).length / taskEvents.length * 100) : 0;
  const courseSeconds = periodEvents.filter(event => event.kind === 'course').reduce((sum, event) => sum + (event.seconds ?? 0), 0);
  const activeDays = new Set(completedEvents.map(event => event.date)).size;
  const questionCount = periodEvents.filter(event => event.kind === 'daily' || event.kind === 'problem').length;
  const kindCounts = (Object.keys(kindNames) as HistoryEvent['kind'][]).map(item => ({
    kind: item,
    count: completedEvents.filter(event => event.kind === item).length,
  }));
  const keyword = query.trim().toLowerCase();
  const visibleEvents = completedEvents.filter(event =>
    (kind === 'all' || event.kind === kind) &&
    (!keyword || `${event.title} ${event.meta}`.toLowerCase().includes(keyword)),
  );
  // 近七天趋势始终基于完整完成事件集，不受范围与月份筛选影响。
  const allCompleted = events.filter(event => event.kind !== 'task' || event.completed);
  const trendDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${today}T12:00:00`);
    date.setDate(date.getDate() - 6 + index);
    const key = dateKey(date);
    return { key, count: allCompleted.filter(event => event.date === key).length };
  });
  const trendPeak = Math.max(...trendDays.map(day => day.count), 1);
  const visibleList = visibleEvents.slice(0, shown);

  return <>
    <div className="workspace-page review-page">
      <header className="workspace-header"><div><h1>学习回顾</h1></div></header>
      <div className="review-range" role="group" aria-label="统计范围">
        {(['week', 'month', 'all'] as const).map(value => <button key={value} className={range === value ? 'active' : ''} aria-pressed={range === value} onClick={() => { setRange(value); setShown(50); }}>{rangeNames[value]}</button>)}
      </div>
      {range === 'month' && <div className="review-month"><button aria-label="上个月" onClick={() => { setMonth(shiftMonth(month, -1)); setShown(50); }}><ChevronLeft size={18}/></button><strong>{monthLabel(month)}</strong><button aria-label="下个月" onClick={() => { setMonth(shiftMonth(month, 1)); setShown(50); }}><ChevronRight size={18}/></button></div>}
      <section className="review-hero" aria-label="阶段概览">
        <div><span>完成事项</span><strong>{taskRate}<small>%</small></strong><p>{taskEvents.filter(event => event.completed).length} / {taskEvents.length} 件</p></div>
        <div><span>看课时长</span><strong>{courseSeconds ? Math.round(courseSeconds / 60) : 0}<small>分钟</small></strong><p>{duration(courseSeconds)}</p></div>
      </section>
      <section className="review-metrics" aria-label="学习指标">
        <div><strong>{activeDays}</strong><span>活跃天数</span></div>
        <div><strong>{questionCount}</strong><span>题目打卡</span></div>
        <div><strong>{periodEvents.filter(event => event.kind === 'review').length}</strong><span>课程复习</span></div>
      </section>
      <section className="review-card">
        <h2>近七天完成量</h2>
        <div className="review-trend" role="img" aria-label={`近七天每天完成记录的数量：${trendDays.map(day => `${day.key} ${day.count} 条`).join('，')}`}>
          {trendDays.map(day => <span key={day.key}><em>{day.count}</em><i className={day.count === 0 ? 'is-zero' : ''} style={{ height: `${Math.max(5, day.count / trendPeak * 82)}px` }} title={`${day.key}：${day.count} 条`}/><small>{Number(day.key.slice(8))} 日</small></span>)}
        </div>
      </section>
      <section className="review-card">
        <h2>做过的事</h2>
        <div className="review-kinds" role="group" aria-label="记录类型">
          <button className={kind === 'all' ? 'active' : ''} onClick={() => { setKind('all'); setShown(50); }}>全部</button>
          {kindCounts.filter(item => item.count > 0).map(item => <button key={item.kind} className={kind === item.kind ? 'active' : ''} onClick={() => { setKind(item.kind); setShown(50); }}>{kindNames[item.kind]} {item.count}</button>)}
        </div>
        <label className="workspace-search review-search"><Search size={17}/><input placeholder="搜索做过的事" value={query} onChange={event => { setQuery(event.target.value); setShown(50); }}/></label>
        <p className="review-count">{visibleEvents.length} 条记录</p>
        {visibleList.length ? visibleList.map(event => <EventRow key={event.id} event={event}/>) : <div className="review-empty">这个范围还没有完成记录</div>}
        {visibleEvents.length > shown && <button className="review-more" onClick={() => setShown(current => current + 50)}>显示更多（还有 {visibleEvents.length - shown} 条）</button>}
      </section>
    </div>
    <MainNav current="review"/>
  </>;
}

function EventRow({ event }: { event: HistoryEvent }) {
  const Icon = event.kind === 'course' ? BookOpen : event.kind === 'review' ? RotateCcw : event.kind === 'daily' || event.kind === 'problem' ? Code2 : event.kind === 'note' ? FileText : event.completed ? CircleCheck : Check;
  const body = <><span className={`history-icon ${event.kind}`}><Icon size={17}/></span><span><strong>{event.title}</strong><small>{event.date.slice(5).replace('-', '/')} · {kindNames[event.kind]} · {event.meta}</small></span>{event.seconds ? <small>{Math.round(event.seconds / 60)} 分钟</small> : null}</>;
  if (!event.route) return <div className="history-row">{body}</div>;
  return <button className="history-row is-linked" onClick={() => go(event.route!)} aria-label={`打开来源：${event.title}`}>{body}</button>;
}
