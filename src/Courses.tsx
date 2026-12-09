import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Grid2X2, List, Search, X } from 'lucide-react';
import './courses.css';
import { getCourseStats, loadCourseProgress } from './CourseDetail';

const courseStats = (id: 'network' | 'os' | 'math') => getCourseStats(id, loadCourseProgress());

type Course = { id: 'network' | 'os' | 'math'; title: string; subtitle: string; icon: string };
const courses: Course[] = [
  { id: 'network', title: '计算机网络', subtitle: '王道 2027 · 408', icon: '/icon-candidates/network-b.png' },
  { id: 'os', title: '操作系统', subtitle: '王道 2027 · 408', icon: '/icon-candidates/os-a.png' },
  { id: 'math', title: '数学 30 讲', subtitle: '张宇基础 30 讲', icon: '/icon-candidates/math-b.png' },
];

export default function Courses({ onBack }: { onBack: () => void }) {
  const [filter, setFilter] = useState('all');
  const [grid, setGrid] = useState(false);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (searching) searchInput.current?.focus();
  }, [searching]);
  function closeSearch() {
    setSearching(false);
    setQuery('');
  }
  const visible = courses.filter(course => {
    const stats = courseStats(course.id);
    return (filter === 'all' || (filter === 'done' ? stats.percent === 100 : stats.percent < 100)) && `${course.title} ${course.subtitle}`.includes(query.trim());
  });

  return <>
    <header className="courses-header"><h1>我的课程</h1><button aria-label="返回今日" className="back-today" onClick={onBack}><ArrowLeft size={19}/></button></header>
    <div className="course-filters">
      <div className="course-filter-chips" role="group" aria-label="课程筛选">{[['all', '全部'], ['done', '已完成'], ['open', '学习中']].map(([value, label]) => <button key={value} aria-pressed={filter === value} className={filter === value ? 'selected' : ''} onClick={() => setFilter(value)}>{label}</button>)}</div>
      <div
        className={`course-search-overlay ${searching ? 'is-open' : ''}`}
        role="search"
        onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) closeSearch();
        }}
      >
        <Search className="course-search-icon" size={16} aria-hidden="true"/>
        <input
          ref={searchInput}
          tabIndex={searching ? 0 : -1}
          placeholder="搜索课程"
          aria-label="课程名称"
          value={query}
          onChange={event => {
            const value = event.target.value;
            setQuery(value);
            if (!value) setSearching(false);
          }}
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
    <section className={`notebooks ${grid ? 'grid' : ''}`} aria-label="课程列表">
      {visible.map(course => <article className="notebook-wrap" key={course.id}>
        <button className="notebook-card" onClick={() => { location.hash = `course/${course.id}`; }} aria-label={`查看${course.title}`}>
          <span className="binding left" aria-hidden="true"/><span className="binding right" aria-hidden="true"/>
          <span className="notebook-body">
            <span className="course-sticker"><img src={course.icon} alt="" width="64" height="64"/></span>
            <strong>{course.title}</strong>
            <span className="course-description">{course.subtitle}</span>
          </span>
        </button>
      </article>)}
      {!visible.length && <div className="courses-empty"><Check size={25} strokeWidth={1.2}/><p>{query ? '没有找到这门课' : '还没有已完成的课程'}</p><button onClick={() => { setFilter('all'); setQuery(''); }}>查看全部课程</button></div>}
    </section>
    <footer className="course-toolbar">
      <div className={`view-switch ${grid ? 'is-grid' : ''}`} role="group" aria-label="课程视图"><span className="view-slider"/><button aria-label="列表视图" aria-pressed={!grid} onClick={() => setGrid(false)}><List size={21} strokeWidth={1.6}/></button><button aria-label="网格视图" aria-pressed={grid} onClick={() => setGrid(true)}><Grid2X2 size={20} strokeWidth={1.5}/></button></div>
    </footer>
  </>;
}
