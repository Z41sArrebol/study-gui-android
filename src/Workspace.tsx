import type { ReactNode } from 'react';
import { ArrowLeft, BookOpen, ChartNoAxesColumnIncreasing, Code2, House, NotebookText, Plus, Settings2, Smartphone } from 'lucide-react';
import GlassNav from './GlassNav';
import NeatIcon from './NeatIcon';

export type Page = 'today' | 'courses' | 'course-detail' | 'review' | 'finance' | 'daily' | 'problems' | 'notes' | 'note' | 'usage' | 'settings' | 'tools';

export function go(page: string) {
  location.hash = page === 'today' ? '' : page;
}
export function PageHeader({ title, subtitle, back, action }: { title: string; subtitle?: string; back?: string; action?: ReactNode }) {
  return <header className="workspace-header">
    {back && <button className="workspace-back" aria-label="返回" onClick={() => go(back)}><ArrowLeft size={19}/></button>}
    <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
    {action && <div className="workspace-action">{action}</div>}
  </header>;
}
export function MainNav({ current, onAdd }: { current: 'today' | 'courses' | 'review'; onAdd?: () => void }) {
  return <footer className="bottom-bar"><GlassNav aria-label="主导航">
    <button aria-current={current === 'today' ? 'page' : undefined} className={current === 'today' ? 'current' : ''} onClick={() => go('today')}><House size={17}/>今日</button>
    <button aria-current={current === 'courses' ? 'page' : undefined} className={current === 'courses' ? 'current' : ''} onClick={() => go('courses')}><BookOpen size={17}/>课程</button>
    <button aria-current={current === 'review' ? 'page' : undefined} className={current === 'review' ? 'current' : ''} onClick={() => go('review')}><ChartNoAxesColumnIncreasing size={17}/>回顾</button>
    <button aria-label="打开记账" onClick={() => go('finance')}><NeatIcon name="wallet" size={17}/>记账</button>
  </GlassNav>{onAdd && <button className="add-button" aria-label="新增事项" onClick={onAdd}><Plus size={25}/></button>}</footer>;
}
export function ToolLinks() {
  return <section className="tool-links" aria-label="更多学习工具">
    <button onClick={() => go('daily')}><span className="tool-symbol amber"><Code2 size={20}/></span><span><strong>每日一题</strong><small>记录力扣打卡</small></span></button>
    <button onClick={() => go('problems')}><span className="tool-symbol blue"><Code2 size={20}/></span><span><strong>数据结构 C 题单</strong><small>7 道热身与 100 道练习</small></span></button>
    <button onClick={() => go('notes')}><span className="tool-symbol violet"><NotebookText size={20}/></span><span><strong>我的笔记</strong><small>计网、C 语言与 Web</small></span></button>
    <button onClick={() => go('usage')}><span className="tool-symbol mint"><Smartphone size={20}/></span><span><strong>手机使用报告</strong><small>看见今天的时间去向</small></span></button>
    <button onClick={() => go('settings')}><span className="tool-symbol gray"><Settings2 size={20}/></span><span><strong>同步与数据</strong><small>设备配对、备份和导出</small></span></button>
  </section>;
}
