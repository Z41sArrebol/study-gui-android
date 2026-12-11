import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Check, Search, X } from 'lucide-react';
import './courses.css';
import { courseIcon, getCourseStats, lecturesByCourse, loadCourseProgress, type CourseId, type CourseProgress } from './courseProgress';
import { dateKey, examDate } from './data';
import { registerOverlayCloser } from './Workspace';

type Course = { id: CourseId; title: string; subtitle: string };
const courses: Course[] = [
  { id: 'network', title: '计算机网络', subtitle: '王道 2027 · 408' },
  { id: 'os', title: '操作系统', subtitle: '王道 2027 · 408' },
  { id: 'math', title: '数学 30 讲', subtitle: '张宇基础 30 讲' },
];

function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  if (!hours) return `${minutes}m`;
  return `${hours}h${String(minutes).padStart(2, '0')}m`;
}

function ExamPace({ stats, progress }: { stats: Record<CourseId, ReturnType<typeof getCourseStats>>; progress: CourseProgress }) {
  const today = dateKey();
  const remainingSeconds = courses.reduce((sum, course) => sum + Math.max(0, stats[course.id].totalSeconds - stats[course.id].doneSeconds), 0);
  // 近 14 个自然日内有明确日期的已完成分 P 片长总和。
  const from = (() => { const date = new Date(`${today}T12:00:00`); date.setDate(date.getDate() - 13); return dateKey(date); })();
  let recentSeconds = 0;
  for (const course of courses) {
    for (const lesson of lecturesByCourse[course.id].flatMap(lecture => lecture.lessons)) {
      const record = progress[lesson.id];
      if (!record) continue;
      lesson.parts.forEach((part, index) => {
        const date = record.parts[String(index + 1)];
        if (date && date >= from && date <= today) recentSeconds += part.seconds;
      });
    }
  }
  const daysLeft = Math.round((new Date(`${examDate}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 86400000);
  const countdown = daysLeft > 0 ? `距 28 考研还有 ${daysLeft} 天` : daysLeft === 0 ? '今天就是初试日，稳住节奏' : `初试已过 ${-daysLeft} 天`;
  const pace = remainingSeconds <= 0
    ? '全部课程已完成'
    : recentSeconds > 0
      ? `按近 14 天打卡片长估算，剩余约需 ${Math.ceil(remainingSeconds / (recentSeconds / 14))} 天`
      : `剩余片长约 ${Math.round(remainingSeconds / 3600)} 小时，暂无近期打卡样本`;
  return <section className="exam-pace" aria-label="考研节奏">
    <div className="exam-pace-info">
      <strong><CalendarDays size={15}/>{countdown}</strong>
      <span>{pace}</span>
    </div>
    <span className="exam-date-tag">{examDate.replaceAll('-', '.')}</span>
  </section>;
}

export default function Courses() {
  const [filter, setFilter] = useState('all');
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  const [progress] = useState(loadCourseProgress);
  const stats = useMemo(() => Object.fromEntries(courses.map(course => [course.id, getCourseStats(course.id, progress)])) as Record<CourseId, ReturnType<typeof getCourseStats>>, [progress]);
  useEffect(() => {
    if (searching) searchInput.current?.focus();
  }, [searching]);
  useEffect(() => {
    if (!searching) return;
    const unregister = registerOverlayCloser(closeSearch);
    return unregister;
  }, [searching]);
  function closeSearch() {
    setSearching(false);
    setQuery('');
  }
  const visible = courses.filter(course => {
    const item = stats[course.id];
    const done = item.totalParts > 0 && item.doneParts === item.totalParts;
    return (filter === 'all' || (filter === 'done' ? done : !done)) && `${course.title} ${course.subtitle}`.includes(query.trim());
  });

  return <>
    <header className="courses-header"><h1>我的课程</h1></header>
    <ExamPace stats={stats} progress={progress}/>
    <div className="course-filters">
      <div className="course-filter-chips" role="group" aria-label="课程筛选">{[['all', '全部'], ['done', '已完成'], ['open', '学习中']].map(([value, label]) => <button key={value} aria-pressed={filter === value} className={filter === value ? 'selected' : ''} onClick={() => setFilter(value)}>{label}</button>)}</div>
      <div
        className={`course-search-overlay ${searching ? 'is-open' : ''}`}
        role="search"
      >
        <Search className="course-search-icon" size={16} aria-hidden="true"/>
        <input
          ref={searchInput}
          tabIndex={searching ? 0 : -1}
          placeholder="搜索课程"
          aria-label="课程名称"
          value={query}
          onChange={event => setQuery(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Escape') closeSearch();
          }}
        />
        <button
          type="button"
          className="course-search-toggle"
          aria-label={searching ? '关闭搜索' : '搜索课程'}
          aria-expanded={searching}
          onClick={() => searching ? closeSearch() : setSearching(true)}
        >
          {searching ? <X size={18}/> : <Search size={18}/>}
        </button>
      </div>
    </div>
    <section className="notebooks" aria-label="课程列表">
      {visible.map(course => {
        const item = stats[course.id];
        const remaining = Math.max(0, item.totalSeconds - item.doneSeconds);
        return <article className="notebook-wrap" key={course.id}>
          <button className="notebook-card" onClick={() => { location.hash = `course/${course.id}`; }} aria-label={`查看${course.title}`}>
            <span className="binding left" aria-hidden="true"/><span className="binding right" aria-hidden="true"/>
            <span className="notebook-body">
              <span className="course-sticker"><img src={courseIcon[course.id]} alt="" width="64" height="64"/></span>
              <strong>{course.title}</strong>
              <span className="course-description">{course.subtitle}</span>
              <span className="course-progress-line">
                <span className="course-progress-mini"><i style={{ width: `${item.percent}%` }}/></span>
                <span className="course-progress-text">分 P {item.doneParts}/{item.totalParts}{remaining > 0 ? ` · 剩 ${formatDuration(remaining)}` : ' · 已完成'}</span>
              </span>
            </span>
          </button>
        </article>;
      })}
      {!visible.length && <div className="courses-empty"><Check size={25} strokeWidth={1.2}/><p>{query ? '没有找到这门课' : '还没有已完成的课程'}</p><button onClick={() => { setFilter('all'); setQuery(''); }}>查看全部课程</button></div>}
    </section>
  </>;
}
