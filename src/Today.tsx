import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, BookOpen, Check, ChevronDown, Circle, Clock3, LayoutGrid, Plus, Sun, X } from 'lucide-react';
import Calendar from './Calendar';
import { FloatingDatePicker } from './DatePickers';
import GlassToast from './GlassToast';
import { GlassSelect, GlassTimePicker } from './GlassControls';
import { GlassMenu, useLongPress } from './LongPress';
import LiquidCheckbox from './LiquidCheckbox';
import { completionDate, dateKey, formatDate, loadTasks, todayKey, writeStorage, type Period, type Task } from './data';
import { courseTitle, lessonRecord, loadCourseProgress, readLastLearning, findLesson } from './courseProgress';
import { MainNav, go } from './Workspace';

const periods: Period[] = ['上午', '下午', '晚上', '未定时'];
const filterOrder = ['all', 'done', 'todo'] as const;

function completedLate(task: Task) {
  const completed = completionDate(task);
  return task.done && Boolean(completed) && completed > task.date;
}

function formatClockShort(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return minutes >= 60 ? `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分` : `${minutes} 分钟`;
}

function ContinueCard() {
  const pointer = readLastLearning();
  if (!pointer) {
    return <button className="course-card" onClick={() => go('courses')}><span className="course-icon"><BookOpen size={23}/></span><span className="course-text"><strong>我的课程</strong><span>查看计网、操作系统与数学 30 讲</span></span><ArrowUpRight size={18} className="course-arrow"/></button>;
  }
  const lesson = findLesson(pointer.courseId, pointer.lessonId)!;
  const record = lessonRecord(loadCourseProgress(), lesson.id);
  const detail = [
    lesson.title,
    record.positionSeconds ? `看到 ${formatClockShort(record.positionSeconds)}${record.positionPart ? ` · P${record.positionPart}` : ''}` : pointer.part ? `正在 P${pointer.part}` : '',
  ].filter(Boolean).join(' · ');
  return <button className="course-card" onClick={() => go(`course/${pointer.courseId}/${encodeURIComponent(pointer.lessonId)}`)}><span className="course-icon"><BookOpen size={23}/></span><span className="course-text"><strong>接着上次的课</strong><span>{courseTitle[pointer.courseId]} · {detail}</span></span><ArrowUpRight size={18} className="course-arrow"/></button>;
}

function TaskRow({ task, today, onToggle, onEdit, onDelete }: { task: Task; today: string; onToggle: () => void; onEdit: () => void; onDelete: () => void }) {
  const [details, setDetails] = useState(false);
  const longPress = useLongPress(() => setDetails(true));
  const late = completedLate(task);
  return <>
    <div className={`task-row ${task.done ? 'done' : ''} ${late ? 'is-late' : ''}`}><LiquidCheckbox checked={task.done} label={`${task.done ? '撤销完成' : '完成'}${task.title}`} onChange={onToggle}/><button className="task-content" {...longPress} onClick={onEdit}><span className="task-title-line"><span className="task-title">{task.title}</span>{late && <span className="late-badge">逾期完成</span>}</span>{(task.time || task.minutes || task.category) && <span className="task-meta">{[task.time, task.minutes ? `预计 ${task.minutes} 分钟` : '', task.category].filter(Boolean).join(' · ')}</span>}</button></div>
    {details && <GlassMenu title={task.title} description={`${formatDate(task.date)} · ${task.period}`} onClose={() => setDetails(false)} actions={[{ label: '编辑事项', onSelect: onEdit }, { label: task.done ? '标记为待完成' : '标记为已完成', active: task.done, onSelect: onToggle }, { label: '删除事项', danger: true, onSelect: onDelete }]}>
      <dl className="glass-menu-details"><dt>具体时间</dt><dd>{task.time || '未设置'}</dd><dt>预计耗时</dt><dd>{task.minutes ? `${task.minutes} 分钟` : '未设置'}</dd><dt>分类</dt><dd>{task.category || '未分类'}</dd><dt>状态</dt><dd><span className={`glass-menu-status ${task.done ? 'is-active' : ''}`}>{task.done ? late ? '逾期完成' : '已完成' : '待完成'}</span></dd>{task.done && <><dt>完成日期</dt><dd>{completionDate(task) || today}</dd></>}</dl>
    </GlassMenu>}
  </>;
}

export default function Today() {
  const [today, setToday] = useState(dateKey);
  const [selected, setSelected] = useState(today);
  const [tasks, setTasks] = useState<Task[]>(loadTasks);
  const [filter, setFilter] = useState('all');
  const [listDir, setListDir] = useState<'none' | 'forward' | 'backward'>('none');
  const [collapsed, setCollapsed] = useState<Period[]>([]);
  const filtersRef = useRef<HTMLDivElement>(null);
  const filterLensRef = useRef<HTMLSpanElement>(null);
  const filterMountedRef = useRef(false);
  const filterTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleted, setDeleted] = useState<Task | null>(null);
  const [deletePending, setDeletePending] = useState<Task | null>(null);
  const [saveError, setSaveError] = useState('');
  const [inputError, setInputError] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    try { writeStorage(todayKey, tasks); setSaveError(''); }
    catch { setSaveError('浏览器未能保存，请保留当前页面后重试。'); }
  }, [tasks]);
  useEffect(() => {
    const update = () => { const next = dateKey(); setToday(next); setSelected(current => current === today ? next : current); };
    const timer = setInterval(update, 60_000);
    window.addEventListener('focus', update);
    return () => { clearInterval(timer); window.removeEventListener('focus', update); };
  }, [today]);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (editing && !dialogRef.current?.open) {
      clearTimeout(closeTimerRef.current);
      setClosing(false);
      dialogRef.current?.showModal();
    }
  }, [editing]);
  useEffect(() => () => {
    clearTimeout(closeTimerRef.current);
    clearTimeout(filterTimerRef.current);
  }, []);

  useLayoutEffect(() => {
    const place = (animate: boolean) => {
      const container = filtersRef.current;
      const lens = filterLensRef.current;
      if (!container || !lens) return;
      const active = container.querySelector<HTMLButtonElement>('button.active');
      if (!active) return;
      if (!animate) {
        lens.style.transition = 'none';
        lens.style.left = `${active.offsetLeft}px`;
        lens.style.width = `${active.offsetWidth}px`;
        void lens.offsetWidth;
        lens.style.transition = '';
        return;
      }
      container.dataset.moving = 'true';
      lens.style.left = `${active.offsetLeft}px`;
      lens.style.width = `${active.offsetWidth}px`;
      clearTimeout(filterTimerRef.current);
      filterTimerRef.current = setTimeout(() => {
        if (filtersRef.current) delete filtersRef.current.dataset.moving;
      }, 320);
    };
    place(filterMountedRef.current);
    filterMountedRef.current = true;
    const onResize = () => place(false);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [filter]);

  function selectDay(nextDate: string) {
    if (nextDate === selected) return;
    setListDir(nextDate > selected ? 'forward' : 'backward');
    setSelected(nextDate);
  }

  function selectFilter(nextFilter: string) {
    if (nextFilter === filter) return;
    const prevIdx = filterOrder.indexOf(filter as typeof filterOrder[number]);
    const nextIdx = filterOrder.indexOf(nextFilter as typeof filterOrder[number]);
    setListDir(nextIdx > prevIdx ? 'forward' : 'backward');
    setFilter(nextFilter);
  }
  useEffect(() => {
    if (inputError) dialogRef.current?.scrollTo({ top: dialogRef.current.scrollHeight, behavior: 'smooth' });
  }, [inputError]);

  function closeDialog() {
    const dialog = dialogRef.current;
    if (!dialog?.open || closing) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      dialog.close();
      setEditing(null);
      return;
    }
    setClosing(true);
    clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setClosing(false);
      dialog.close();
      setEditing(null);
    }, 210);
  }

  const dayTasks = tasks.filter(task => task.date === selected);
  const doneCount = dayTasks.filter(task => task.done).length;
  const visibleTasks = dayTasks.filter(task => filter === 'all' || (filter === 'done' ? task.done : !task.done));
  const dayStates = new Map<string, 'done' | 'partial' | 'open'>();
  for (const date of new Set(tasks.map(task => task.date))) {
    const dateTasks = tasks.filter(task => task.date === date);
    const done = dateTasks.filter(task => task.done).length;
    dayStates.set(date, done === 0 ? 'open' : done === dateTasks.length ? 'done' : 'partial');
  }
  function addTask() { setEditing({ id: crypto.randomUUID(), date: selected, title: '', period: '未定时', category: '', minutes: '', time: '', done: false }); }
  function saveTask(event: FormEvent) {
    event.preventDefault();
    if (!editing?.title.trim()) {
      setInputError('先写下要做什么，再保存事项。');
      return;
    }
    if (editing.minutes && (Number(editing.minutes) < 1 || Number(editing.minutes) > 1440)) {
      setInputError('预计耗时请填写 1 到 1440 分钟。');
      return;
    }
    const saved = { ...editing, title: editing.title.trim() };
    setTasks(current => current.some(task => task.id === saved.id) ? current.map(task => task.id === saved.id ? saved : task) : [...current, saved]);
    setInputError('');
    closeDialog();
  }
  function removeTask() {
    if (!deletePending) return;
    setTasks(current => current.filter(task => task.id !== deletePending.id));
    setDeleted(deletePending);
    setDeletePending(null);
  }
  return <>
    <div className="today-content">
      <header className="page-header"><div><h1>Hey, Zhirui</h1><p>今天也慢慢向前。</p></div><div className="header-actions"><button className="sun-button" aria-label="回到今天" onClick={() => selectDay(today)}><Sun size={23}/></button><button className="tools-button" onClick={() => go('tools')}><LayoutGrid size={16}/><span>工具</span></button></div></header>
      <ContinueCard/>
      <Calendar selected={selected} today={today} dayStates={dayStates} onSelect={selectDay}/>
      <section className="task-panel" aria-label="当日事项">
        <div className="filters" ref={filtersRef} role="group" aria-label="事项筛选"><span className="filter-lens" ref={filterLensRef} aria-hidden="true"/>{[['all', '全部事项', <Sun size={13}/>], ['done', '已完成', <Check size={13}/>], ['todo', '待完成', <Clock3 size={13}/>]].map(([value, label, icon]) => <button key={String(value)} aria-pressed={filter === value} className={filter === value ? 'active' : ''} onClick={() => selectFilter(String(value))}>{icon}{label}</button>)}</div>
        <div className={`task-list-stage ${listDir !== 'none' ? `dir-${listDir}` : ''}`} key={`${selected}-${filter}`}>
          <div className="task-groups">{periods.map(period => {
            const groupTasks = visibleTasks.filter(task => task.period === period);
            if (!groupTasks.length) return null;
            const isCollapsed = collapsed.includes(period);
            return <section className="task-group" key={period}><button className="group-heading" aria-expanded={!isCollapsed} onClick={() => setCollapsed(current => isCollapsed ? current.filter(item => item !== period) : [...current, period])}><ChevronDown size={13} className={isCollapsed ? 'rotated' : ''}/><h2>{period}</h2><span>{groupTasks.length}</span></button>
              {!isCollapsed && groupTasks.map(task => <TaskRow key={task.id} task={task} today={today} onEdit={() => setEditing(task)} onDelete={() => setDeletePending(task)} onToggle={() => setTasks(current => current.map(item => item.id === task.id ? { ...item, done: !item.done, completedAt: item.done ? undefined : new Date().toISOString(), completedDate: item.done ? undefined : today } : item))}/>) }
            </section>;
          })}</div>
          {!visibleTasks.length && <div className="empty-state"><Circle size={24}/><p>{filter === 'done' ? '完成的小事，会留在这里。' : filter === 'todo' && dayTasks.length ? '这一天的事项都完成了。' : '给这一天留一件小事。'}</p><button onClick={addTask}>添加事项 <Plus size={14}/></button></div>}
        </div>
        <div className="panel-footer"><span>{selected === today ? '今天' : formatDate(selected)}完成 {doneCount} / {dayTasks.length} 件</span><span className="completion-track"><i style={{ width: `${dayTasks.length ? doneCount / dayTasks.length * 100 : 0}%` }}/></span></div>
      </section>
    </div>
    <MainNav current="today" onAdd={addTask}/>
    {deletePending && <GlassMenu title="删除这件小事？" description={`「${deletePending.title}」将从 ${formatDate(deletePending.date)} 的事项中移除。`} onClose={() => setDeletePending(null)} actions={[{ label: '保留事项', onSelect: () => {} }, { label: '确认删除', danger: true, onSelect: removeTask }]}/>}
    {saveError ? <GlassToast message={saveError} tone="error" onDismiss={() => setSaveError('')}/> : deleted && <GlassToast message={`已删除「${deleted.title}」`} action="撤销" onAction={() => { setTasks(current => [...current, deleted]); setDeleted(null); }} onDismiss={() => setDeleted(null)}/>}
    <dialog
      ref={dialogRef}
      onCancel={event => { event.preventDefault(); closeDialog(); }}
      onClick={event => { if (event.target === dialogRef.current) closeDialog(); }}
      onClose={() => { clearTimeout(closeTimerRef.current); setClosing(false); setEditing(null); }}
      className={`task-dialog ${closing ? 'is-closing' : ''}`}
    >{editing && <form noValidate onSubmit={saveTask}>
      <div className="sheet-handle"/><div className="sheet-header"><h2>{tasks.some(task => task.id === editing.id) ? '编辑事项' : '新的一件小事'}</h2><button type="button" aria-label="关闭" onClick={closeDialog}><X size={20}/></button></div>
      <input autoFocus maxLength={500} className="title-input" aria-label="事项标题" placeholder="想做什么？" value={editing.title} onChange={event => { setEditing({ ...editing, title: event.target.value }); setInputError(''); }}/>
      <div className="field-row"><div className="task-date-field"><span>日期</span><FloatingDatePicker value={editing.date} portalRoot={dialogRef.current} onChange={date => setEditing({ ...editing, date })}/></div><label>时段<GlassSelect label="时段" value={editing.period} options={periods.map(period => ({ value: period, label: period }))} onChange={period => setEditing({ ...editing, period: period as Period })}/></label></div>
      <div className="field-row"><label>具体时间 <small>选填</small><GlassTimePicker value={editing.time} portalRoot={dialogRef.current} onChange={time => { const hour = Number(time.split(':')[0]); setEditing({ ...editing, time, period: time ? hour < 12 ? '上午' : hour < 18 ? '下午' : '晚上' : editing.period }); }}/></label><label>预计耗时 <small>选填</small><div className="minutes-input"><input aria-label="预计耗时（分钟）" type="number" min="1" max="1440" placeholder="30" value={editing.minutes} onChange={event => setEditing({ ...editing, minutes: event.target.value })}/><span>分钟</span></div></label></div>
      <label className="category-label">分类 <small>选填</small><input placeholder="考研、校内、生活…" maxLength={30} value={editing.category} onChange={event => setEditing({ ...editing, category: event.target.value })}/></label>
      {inputError && <GlassToast className="dialog-toast" message={inputError} tone="error" onDismiss={() => setInputError('')}/>}
      <button className="save-button" type="submit">保存事项 <ArrowUpRight size={18}/></button>
    </form>}</dialog>
  </>;
}
