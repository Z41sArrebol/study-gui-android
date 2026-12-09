import { useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, BookOpenCheck, Check, ChevronDown, Flag, MapPin, RotateCcw, Search, Undo2, X } from 'lucide-react';
import courseData from './courses.json';
import GlassToast from './GlassToast';
import { GlassMenu, useLongPress } from './LongPress';
import { GlassSelect } from './GlassControls';
import './course-detail.css';

type Part = { title: string; seconds: number };
type Lesson = { id: string; title: string; seconds: number; parts: Part[] };
type Lecture = { label: string; title: string; lessons: Lesson[] };
export type CourseId = 'network' | 'os' | 'math';
export type LessonRecord = {
  parts: Record<string, string>;
  completedAt?: string;
  practice?: boolean;
  revisit?: boolean;
  reviews: string[];
  positionSeconds?: number;
  positionPart?: number;
};
export type CourseProgress = Record<string, LessonRecord>;

export const lecturesByCourse = courseData as Record<CourseId, Lecture[]>;
export const courseTitle: Record<CourseId, string> = { network: '计算机网络', os: '操作系统', math: '数学 30 讲' };
export const courseIcon: Record<CourseId, string> = { network: '/icon-candidates/network-b.png', os: '/icon-candidates/os-a.png', math: '/icon-candidates/math-b.png' };
export const progressKey = 'study-mobile:course-progress:v1';

function localDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  if (!hours) return `${minutes}m`;
  return `${hours}h${String(minutes).padStart(2, '0')}m`;
}
function formatClock(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  const rest = seconds % 60;
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}` : `${minutes}:${String(rest).padStart(2, '0')}`;
}
function parseClock(text: string) {
  const value = text.trim();
  if (!value) return null;
  if (!/^\d+(?::\d+){0,2}$/.test(value)) return undefined;
  const seconds = value.split(':').reduce((total, part) => total * 60 + Number(part), 0);
  return Number.isSafeInteger(seconds) ? seconds : undefined;
}
function doneDate(date?: string) {
  return date ? `${Number(date.slice(5, 7))}月${Number(date.slice(8, 10))}日` : '';
}

export function loadCourseProgress(): CourseProgress {
  try {
    const saved = JSON.parse(localStorage.getItem(progressKey) || '{}') as Record<string, unknown>;
    return Object.fromEntries(Object.entries(saved).map(([id, value]) => {
      // 兼容早期原型仅保存分 P 数组的数据。
      if (Array.isArray(value)) return [id, { parts: Object.fromEntries(value.map(part => [String(part), ''])), reviews: [] }];
      const record = value as Partial<LessonRecord>;
      return [id, { ...record, parts: record.parts ?? {}, reviews: record.reviews ?? [] }];
    }));
  } catch {
    return {};
  }
}

export function lessonRecord(progress: CourseProgress, id: string): LessonRecord {
  return progress[id] ?? { parts: {}, reviews: [] };
}
export function isLessonDone(lesson: Lesson, record: LessonRecord) {
  return lesson.parts.every((_, index) => String(index + 1) in record.parts);
}
export function getCourseStats(courseId: CourseId, progress: CourseProgress) {
  const lessons = lecturesByCourse[courseId].flatMap(lecture => lecture.lessons);
  let doneLessons = 0;
  let doneParts = 0;
  let doneSeconds = 0;
  let practiceCount = 0;
  let reviewCount = 0;
  for (const lesson of lessons) {
    const record = lessonRecord(progress, lesson.id);
    if (isLessonDone(lesson, record)) doneLessons += 1;
    if (record.practice) practiceCount += 1;
    reviewCount += record.reviews.length;
    lesson.parts.forEach((part, index) => {
      if (!(String(index + 1) in record.parts)) return;
      doneParts += 1;
      doneSeconds += part.seconds;
    });
  }
  const totalParts = lessons.reduce((sum, lesson) => sum + lesson.parts.length, 0);
  const totalSeconds = lessons.reduce((sum, lesson) => sum + lesson.seconds, 0);
  return { doneLessons, totalLessons: lessons.length, doneParts, totalParts, doneSeconds, totalSeconds, practiceCount, reviewCount, percent: Math.round(doneParts / totalParts * 100) };
}

function PartEntry({ lesson, part, index, date, onToggle }: { lesson: Lesson; part: Part; index: number; date?: string; onToggle: () => void }) {
  const [details, setDetails] = useState(false);
  const longPress = useLongPress(() => setDetails(true));
  const done = Boolean(date);
  return <>
    <div className="part-row">
      <label className="lesson-check"><input type="checkbox" checked={done} onChange={onToggle} aria-label={`${done ? '撤销完成' : '完成'}${part.title}`}/><span>{done && <Check size={11} strokeWidth={2.8}/>}</span></label>
      <button type="button" className="part-title" {...longPress} onClick={() => setDetails(true)}>{part.title}</button>
      <span className="part-duration">{formatDuration(part.seconds)}</span>
      <span className="part-date">{doneDate(date)}</span>
    </div>
    {details && <GlassMenu title={part.title} description={`${lesson.title} · 第 ${index + 1} 段`} onClose={() => setDetails(false)} actions={[{ label: done ? '标记为未完成' : '标记为已完成', active: done, onSelect: onToggle }]}>
      <dl className="glass-menu-details"><dt>本节时长</dt><dd>{formatDuration(part.seconds)}</dd><dt>完成日期</dt><dd>{date || '尚未完成'}</dd><dt>状态</dt><dd><span className={`glass-menu-status ${done ? 'is-active' : ''}`}>{done ? '已看完' : '待看'}</span></dd></dl>
    </GlassMenu>}
  </>;
}

function LessonEntry({ lesson, record, done, open, children, onExpand, onToggle, onUpdate }: {
  lesson: Lesson;
  record: LessonRecord;
  done: boolean;
  open: boolean;
  children: React.ReactNode;
  onExpand: () => void;
  onToggle: () => void;
  onUpdate: (update: (record: LessonRecord) => LessonRecord) => void;
}) {
  const [details, setDetails] = useState(false);
  const longPress = useLongPress(() => setDetails(true));
  return <>
    <div className="lesson-row">
      <label className="lesson-check"><input type="checkbox" checked={done} onChange={onToggle} aria-label={`${done ? '撤销完成' : '完成'}${lesson.title}`}/><span>{done && <Check size={11} strokeWidth={2.8}/>}</span></label>
      <button className="lesson-main" aria-expanded={open} {...longPress} onClick={onExpand}>
        <span className="lesson-title-row">
          <span className="lesson-title">{lesson.title}</span>
          <span className="lesson-meta">{lesson.parts.length > 1 && <small>{lesson.parts.length} 段</small>}{formatDuration(lesson.seconds)}</span>
          <ChevronDown size={14} className={open ? 'part-chevron rotated' : 'part-chevron'}/>
        </span>
        {done && record.completedAt && <span className="lesson-done-date"><Check size={11}/>{doneDate(record.completedAt)}看完</span>}
      </button>
    </div>
    {open && children}
    {details && <GlassMenu title={lesson.title} description={`${lesson.parts.length} 段 · ${formatDuration(lesson.seconds)}`} onClose={() => setDetails(false)} actions={[
      { label: done ? '整节标记为未完成' : '整节标记为已完成', active: done, onSelect: onToggle },
      { label: record.practice ? '取消已练习' : '标记为已练习', active: record.practice, onSelect: () => onUpdate(current => ({ ...current, practice: !current.practice })) },
      { label: record.revisit ? '取消待回看' : '标记为待回看', active: record.revisit, onSelect: () => onUpdate(current => ({ ...current, revisit: !current.revisit })) },
      { label: `记一次复习 · 已复习 ${record.reviews.length} 次`, onSelect: () => onUpdate(current => ({ ...current, reviews: [...current.reviews, localDate()] })) },
    ]}>
      <dl className="glass-menu-details"><dt>看课状态</dt><dd><span className={`glass-menu-status ${done ? 'is-active' : ''}`}>{done ? '已看完' : '未完成'}</span></dd><dt>完成日期</dt><dd>{record.completedAt || '尚未完成'}</dd><dt>练习状态</dt><dd><span className={`glass-menu-status ${record.practice ? 'is-active' : ''}`}>{record.practice ? '已练习' : '未练习'}</span></dd><dt>回看标记</dt><dd><span className={`glass-menu-status ${record.revisit ? 'is-review' : ''}`}>{record.revisit ? '待回看' : '无标记'}</span></dd></dl>
    </GlassMenu>}
  </>;
}

export default function CourseDetail({ courseId, onBack }: { courseId: CourseId; onBack: () => void }) {
  const lectures = lecturesByCourse[courseId];
  const [progress, setProgress] = useState<CourseProgress>(loadCourseProgress);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [openParts, setOpenParts] = useState<string[]>([]);
  const [status, setStatus] = useState<'all' | 'todo' | 'done'>('all');
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [positionLesson, setPositionLesson] = useState('');
  const [positionText, setPositionText] = useState('');
  const [positionPart, setPositionPart] = useState('');
  const [formError, setFormError] = useState('');
  const [saveError, setSaveError] = useState('');
  const stats = getCourseStats(courseId, progress);
  const keyword = query.trim().toLowerCase();
  const visibleLectures = useMemo(() => lectures.map(lecture => ({
    ...lecture,
    lessons: lecture.lessons.filter(lesson => {
      const done = isLessonDone(lesson, lessonRecord(progress, lesson.id));
      if (status === 'done' && !done) return false;
      if (status === 'todo' && done) return false;
      const text = `${lecture.label} ${lecture.title} ${lesson.title} ${lesson.parts.map(part => part.title).join(' ')}`.toLowerCase();
      return !keyword || text.includes(keyword);
    }),
  })).filter(lecture => lecture.lessons.length > 0), [lectures, progress, status, keyword]);
  const allOpen = visibleLectures.length > 0 && visibleLectures.every(lecture => expanded.includes(lecture.label));

  function updateLesson(id: string, update: (record: LessonRecord) => LessonRecord) {
    const next = { ...progress, [id]: update(lessonRecord(progress, id)) };
    try {
      localStorage.setItem(progressKey, JSON.stringify(next));
      setProgress(next);
      setSaveError('');
    } catch {
      setSaveError('记录未能保存，请检查浏览器存储空间后重试。');
    }
  }
  function togglePart(lesson: Lesson, partNumber: number) {
    updateLesson(lesson.id, record => {
      const parts = { ...record.parts };
      if (String(partNumber) in parts) delete parts[String(partNumber)];
      else parts[String(partNumber)] = localDate();
      const previousCompletedAt = record.completedAt;
      const done = lesson.parts.every((_, index) => String(index + 1) in parts);
      // 整节完成日期取首次满足全部分 P 完成的日期，中途撤销不改变首次完成日。
      const completedAt = previousCompletedAt ?? (done ? localDate() : undefined);
      return { ...record, parts, completedAt };
    });
  }
  function toggleLesson(lesson: Lesson) {
    updateLesson(lesson.id, record => {
      if (isLessonDone(lesson, record)) return { ...record, parts: {}, completedAt: undefined };
      const today = localDate();
      return { ...record, parts: Object.fromEntries(lesson.parts.map((_, index) => [String(index + 1), today])), completedAt: today };
    });
  }
  function editPosition(lesson: Lesson) {
    if (positionLesson === lesson.id) {
      setPositionLesson('');
      return;
    }
    const record = lessonRecord(progress, lesson.id);
    setPositionLesson(lesson.id);
    setPositionText(record.positionSeconds ? formatClock(record.positionSeconds) : '');
    setPositionPart(record.positionPart ? String(record.positionPart) : '');
    setFormError('');
  }
  function savePosition(event: FormEvent, lesson: Lesson) {
    event.preventDefault();
    const seconds = parseClock(positionText);
    if (seconds === undefined) {
      setFormError('请输入 15:30、1:02:15 或秒数，留空表示清除。');
      return;
    }
    updateLesson(lesson.id, record => ({
      ...record,
      positionSeconds: seconds || undefined,
      positionPart: seconds && positionPart ? Number(positionPart) : undefined,
    }));
    setPositionLesson('');
    setFormError('');
  }

  return <>
    <header className="detail-header">
      <button className="detail-back" aria-label="返回课程列表" onClick={onBack}><ArrowLeft size={19}/></button>
      <h1>{courseTitle[courseId]}</h1>
      <button className="detail-search" aria-label={searching ? '关闭搜索' : '搜索'} onClick={() => { setSearching(!searching); setQuery(''); }}>{searching ? <X size={17}/> : <Search size={17}/>}</button>
    </header>
    <section className="course-progress-card" aria-label="课程进度">
      <img src={courseIcon[courseId]} alt="" width="50" height="50"/>
      <div className="course-progress-numbers">
        <strong>{stats.percent}<small>%</small></strong>
        <span>已看 {formatDuration(stats.doneSeconds)} / {formatDuration(stats.totalSeconds)}</span>
      </div>
      <span className="course-progress-track"><i style={{ width: `${stats.percent}%` }}/></span>
      <div className="course-progress-stats">
        <span>看课 <b>{stats.doneLessons}/{stats.totalLessons}</b> 节</span>
        <span>分 P <b>{stats.doneParts}/{stats.totalParts}</b> 段</span>
        <span>练习 <b>{stats.practiceCount}</b> 节</span>
        <span>复习 <b>{stats.reviewCount}</b> 次</span>
      </div>
    </section>
    <div className="detail-actions">
      <div className="detail-filter" role="group" aria-label="完成状态筛选">
        {([['all', '全部'], ['todo', '未完成'], ['done', '已完成']] as const).map(([value, label]) => <button key={value} aria-pressed={status === value} className={status === value ? 'selected' : ''} onClick={() => setStatus(value)}>{label}</button>)}
      </div>
      <button className="expand-all" onClick={() => setExpanded(allOpen ? [] : visibleLectures.map(lecture => lecture.label))}>{allOpen ? '全部收起' : '全部展开'}</button>
    </div>
    {searching && <div className="detail-search-field"><Search size={15}/><input autoFocus value={query} placeholder="搜索章次、小节或视频" aria-label="搜索章次或小节" onChange={event => setQuery(event.target.value)}/></div>}
    <section className="lecture-list" aria-label="课程章节">
      {visibleLectures.map(lecture => {
        const isOpen = expanded.includes(lecture.label);
        const doneCount = lecture.lessons.filter(lesson => isLessonDone(lesson, lessonRecord(progress, lesson.id))).length;
        return <article className="lecture" key={lecture.label}>
          <button className="lecture-head" aria-expanded={isOpen} onClick={() => setExpanded(current => current.includes(lecture.label) ? current.filter(item => item !== lecture.label) : [...current, lecture.label])}>
            <span className="lecture-label">{lecture.label}</span>
            <span className="lecture-title">{lecture.title}</span>
            <span className="lecture-meta">{formatDuration(lecture.lessons.reduce((sum, lesson) => sum + lesson.seconds, 0))}<small>{doneCount}/{lecture.lessons.length} 节</small></span>
            <ChevronDown size={15} className={isOpen ? 'rotated' : ''}/>
          </button>
          {isOpen && lecture.lessons.map(lesson => {
            const record = lessonRecord(progress, lesson.id);
            const done = isLessonDone(lesson, record);
            const open = openParts.includes(lesson.id);
            return <div className={`lesson ${done ? 'is-done' : ''}`} key={lesson.id}>
              <LessonEntry lesson={lesson} record={record} done={done} open={open} onExpand={() => setOpenParts(current => current.includes(lesson.id) ? current.filter(id => id !== lesson.id) : [...current, lesson.id])} onToggle={() => toggleLesson(lesson)} onUpdate={update => updateLesson(lesson.id, update)}>
              <div className="lesson-details">
                {lesson.parts.length > 1 && <div className="lesson-part-list">{lesson.parts.map((part, index) => {
                  const date = record.parts[String(index + 1)] || record.completedAt;
                  return <PartEntry key={index} lesson={lesson} part={part} index={index} date={date} onToggle={() => togglePart(lesson, index + 1)}/>;
                })}</div>}
                <div className="lesson-actions">
                  <button aria-pressed={record.practice ?? false} onClick={() => updateLesson(lesson.id, current => ({ ...current, practice: !current.practice }))}><BookOpenCheck size={14}/>{record.practice ? '已练习' : '练习'}</button>
                  <button aria-pressed={record.revisit ?? false} onClick={() => updateLesson(lesson.id, current => ({ ...current, revisit: !current.revisit }))}><Flag size={13}/>{record.revisit ? '待回看' : '标记回看'}</button>
                  <button className={record.positionSeconds ? 'has-value' : ''} aria-expanded={positionLesson === lesson.id} onClick={() => editPosition(lesson)}><MapPin size={13}/>{record.positionSeconds ? `看到 ${formatClock(record.positionSeconds)}${record.positionPart ? ` · P${record.positionPart}` : ''}` : '续看位置'}</button>
                </div>
                <div className="lesson-review-row">
                  <button onClick={() => updateLesson(lesson.id, current => ({ ...current, reviews: [...current.reviews, localDate()] }))}><RotateCcw size={13}/>记一次复习{record.reviews.length > 0 && ` · 已复习 ${record.reviews.length} 次`}</button>
                  {record.reviews.length > 0 && <button className="review-undo" aria-label={`撤销${lesson.title}的一次复习`} onClick={() => updateLesson(lesson.id, current => ({ ...current, reviews: current.reviews.slice(0, -1) }))}><Undo2 size={13}/>撤销</button>}
                </div>
                {positionLesson === lesson.id && <form className="position-form" onSubmit={event => savePosition(event, lesson)}>
                  <label>看到的时间点<input autoFocus value={positionText} placeholder="如 15:30，留空清除" onChange={event => { setPositionText(event.target.value); setFormError(''); }}/></label>
                  {lesson.parts.length > 1 && <label>第几段<GlassSelect label="续看的分 P" value={positionPart} options={[{ value: '', label: '未指定' }, ...lesson.parts.map((_, index) => ({ value: String(index + 1), label: `P${index + 1}` }))]} onChange={setPositionPart}/></label>}
                  <div><button type="button" onClick={() => setPositionLesson('')}>取消</button><button type="submit">保存断点</button></div>
                </form>}
              </div>
              </LessonEntry>
            </div>;
          })}
        </article>;
      })}
      {visibleLectures.length === 0 && <div className="detail-empty">没有匹配的小节</div>}
    </section>
    {formError ? <GlassToast message={formError} tone="error" onDismiss={() => setFormError('')}/> : saveError && <GlassToast message={saveError} tone="error" onDismiss={() => setSaveError('')}/>}
  </>;
}
