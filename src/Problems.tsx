import { useState } from 'react';
import { Check, ChevronDown, ExternalLink, Search } from 'lucide-react';
import problems from './ds-problems.json';
import GlassToast from './GlassToast';
import { dateKey, loadProblemProgress, problemsKey, writeStorage } from './data';
import { PageHeader } from './Workspace';

type Problem = {
  id: string; no: string; platform: string; pid: string; title: string; url: string;
  mode: string; syntax?: string; focus?: string; criteria: string; advanced?: boolean;
};
type ProblemModule = { id: string; range: string; title: string; problems: Problem[] };
const modules = problems as ProblemModule[];
export default function Problems() {
  const [done, setDone] = useState(loadProblemProgress);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'todo' | 'done'>('all');
  const [open, setOpen] = useState<string[]>(['warmup']);
  const [detail, setDetail] = useState('');
  const [error, setError] = useState('');
  const keyword = query.trim().toLowerCase();
  const all = modules.flatMap(module => module.problems);
  const doneCount = all.filter(problem => done[problem.id]).length;
  function toggle(problem: Problem) {
    const next = { ...done };
    if (next[problem.id]) delete next[problem.id]; else next[problem.id] = dateKey();
    try { writeStorage(problemsKey, next); setDone(next); setError(''); }
    catch { setError('完成状态未能保存，请稍后重试。'); }
  }
  return <div className="workspace-page">
    <PageHeader title="数据结构 C 题单" subtitle={`${all.length} 道练习，按自己的节奏推进`} back="today"/>
    <section className="compact-progress"><strong>{doneCount}<small> / {all.length}</small></strong><span>已完成题目</span><div><i style={{ width: `${all.length > 0 ? doneCount / all.length * 100 : 0}%` }}/></div></section>
    <label className="workspace-search"><Search size={17}/><input placeholder="搜索题名、题号或训练重点" value={query} onChange={event => setQuery(event.target.value)}/></label>
    <div className="segment-control">{(['all', 'todo', 'done'] as const).map(value => <button key={value} className={filter === value ? 'active' : ''} onClick={() => setFilter(value)}>{value === 'all' ? '全部题目' : value === 'todo' ? '待练习' : '已完成'}</button>)}</div>
    <div className="problem-modules">{modules.map(module => {
      const visible = module.problems.filter(problem => (!keyword || `${problem.no} ${problem.title} ${problem.syntax ?? ''} ${problem.focus ?? ''}`.toLowerCase().includes(keyword)) && (filter === 'all' || (filter === 'done') === Boolean(done[problem.id])));
      if (!visible.length) return null;
      const expanded = open.includes(module.id) || Boolean(keyword) || filter !== 'all';
      const moduleDone = module.problems.filter(problem => done[problem.id]).length;
      return <section className="problem-module" key={module.id}>
        <button className="problem-module-head" aria-expanded={expanded} onClick={() => setOpen(current => current.includes(module.id) ? current.filter(id => id !== module.id) : [...current, module.id])}><span><strong>{module.title}</strong><small>{module.range} · {moduleDone}/{module.problems.length} 题</small></span><ChevronDown size={17} className={expanded ? 'rotated' : ''}/></button>
        <div className={`accordion-panel ${expanded ? 'is-open' : ''}`} {...(!expanded ? { inert: '' } : {})} aria-hidden={!expanded}>
          <div className="accordion-inner">
            <div className="problem-list">{visible.map(problem => {
              const isDetailOpen = detail === problem.id;
              return <article key={problem.id} className={done[problem.id] ? 'problem-item completed' : 'problem-item'}>
                <div className="problem-row"><label className="lesson-check"><input type="checkbox" checked={Boolean(done[problem.id])} aria-label={`${done[problem.id] ? '撤销完成' : '完成'}${problem.title}`} onChange={() => toggle(problem)}/><span>{done[problem.id] && <Check size={11}/>}</span></label><button className="problem-title" aria-expanded={isDetailOpen} onClick={() => setDetail(isDetailOpen ? '' : problem.id)}><strong><small>{problem.no}</small>{problem.title}</strong><span>{problem.platform === 'lc' ? '力扣' : '洛谷'} · {problem.syntax ?? problem.focus}{done[problem.id] && ` · ${done[problem.id]} 完成`}</span></button><ChevronDown size={15} className={isDetailOpen ? 'rotated' : ''}/></div>
                <div className={`accordion-panel ${isDetailOpen ? 'is-open' : ''}`} {...(!isDetailOpen ? { inert: '' } : {})} aria-hidden={!isDetailOpen}>
                  <div className="accordion-inner">
                    <div className="problem-detail"><dl><dt>训练重点</dt><dd>{problem.syntax ?? problem.focus}</dd><dt>完成标准</dt><dd>{problem.criteria}</dd><dt>提交方式</dt><dd>{problem.mode === 'interface' ? '平台核心接口，使用 C 语言' : '完整程序，使用 C 语言'}</dd></dl><a href={problem.url} target="_blank" rel="noreferrer">打开原题 <ExternalLink size={14}/></a></div>
                  </div>
                </div>
              </article>;
            })}</div>
          </div>
        </div>
      </section>;
    })}</div>
    {error && <GlassToast message={error} tone="error" onDismiss={() => setError('')}/>}
  </div>;
}
