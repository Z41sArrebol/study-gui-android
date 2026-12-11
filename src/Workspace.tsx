import type { ReactNode } from 'react';
import { ArrowLeft, BookOpen, ChartNoAxesColumnIncreasing, Code2, House, NotebookText, Plus, Settings2, Smartphone } from 'lucide-react';
import GlassNav from './GlassNav';
import NeatIcon from './NeatIcon';

export type Page = 'today' | 'courses' | 'course-detail' | 'review' | 'finance' | 'daily' | 'problems' | 'notes' | 'note' | 'usage' | 'settings' | 'tools' | 'calendar-demo';

const overlayClosers: Array<() => void> = [];

/** 浮层打开时登记关闭函数，返回注销函数；关闭或卸载时必须调用注销。 */
export function registerOverlayCloser(close: () => void) {
  overlayClosers.push(close);
  return () => {
    const index = overlayClosers.lastIndexOf(close);
    if (index >= 0) overlayClosers.splice(index, 1);
  };
}

/** 弹出并关闭最顶层浮层；栈为空时返回 false。 */
export function closeTopOverlay() {
  const close = overlayClosers.pop();
  if (!close) return false;
  close();
  return true;
}

const parentRoutes: Array<[RegExp, string]> = [
  [/^course\//, 'courses'],
  [/^note\//, 'notes'],
  [/^finance\//, 'finance'],
];

const recentHashes: string[] = [];

/** 记录最近访问的站内地址；重新进入已在栈中的地址时截断其后的历史。 */
export function rememberRoute(hash = location.hash.slice(1)) {
  const current = recentHashes[recentHashes.length - 1];
  if (current === hash) return;
  // 再次进入已知页面时，该页之后的旧历史已失效，先截断再追加。
  const previous = recentHashes.lastIndexOf(hash);
  if (previous >= 0) recentHashes.length = previous;
  recentHashes.push(hash);
  if (recentHashes.length > 30) recentHashes.shift();
}

/** 像浏览器后退一样返回：目标已在栈中则截断其后的历史，避免子页残留在前面。 */
function goBackTo(target: string) {
  const previous = recentHashes.lastIndexOf(target);
  if (previous >= 0) {
    recentHashes.length = previous + 1;
  }
  go(target);
}

/** 离开记账编辑页时主动移除栈中的 finance/edit，防止已删账单被返回键重新打开。 */
export function forgetFinanceEdit() {
  const index = recentHashes.indexOf('finance/edit');
  if (index >= 0) recentHashes.splice(index, 1);
}

export function currentRoute() {
  return location.hash.slice(1);
}

/** 站内逐层返回：优先访问栈，子路由回固定父页，其余二级页回今日。 */
export function goBack(fallback = 'today') {
  const hash = location.hash.slice(1);
  if (!hash) {
    go(fallback);
    return;
  }
  // 返回键不制造新历史：当前页还没被 hashchange 记录时，以栈顶为当前页。
  if (!recentHashes.includes(hash) && recentHashes.length) {
    recentHashes.pop();
    go(recentHashes[recentHashes.length - 1] ?? fallback);
    return;
  }
  const index = recentHashes.lastIndexOf(hash);
  if (index > 0) {
    recentHashes.length = index;
    const previous = recentHashes[index - 1];
    go(previous);
    return;
  }
  if (index === 0) recentHashes.length = 0;
  const parent = parentRoutes.find(([pattern]) => pattern.test(hash));
  go(parent ? parent[1] : fallback);
}

export function go(page: string) {
  location.hash = page === 'today' ? '' : page;
}
export function PageHeader({ title, subtitle, back, action }: { title: string; subtitle?: string; back?: string; action?: ReactNode }) {
  return <header className="workspace-header">
    {back && <button className="workspace-back" aria-label="返回" onClick={() => goBackTo(back)}><ArrowLeft size={19} /></button>}
    <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
    {action && <div className="workspace-action">{action}</div>}
  </header>;
}
export function MainNav({ current, onAdd }: { current: 'today' | 'courses' | 'review'; onAdd?: () => void }) {
  return <footer className="bottom-bar"><GlassNav aria-label="主导航">
    <button aria-current={current === 'today' ? 'page' : undefined} className={current === 'today' ? 'current' : ''} onClick={() => go('today')}><House size={17} />今日</button>
    <button aria-current={current === 'courses' ? 'page' : undefined} className={current === 'courses' ? 'current' : ''} onClick={() => go('courses')}><BookOpen size={17} />课程</button>
    <button aria-current={current === 'review' ? 'page' : undefined} className={current === 'review' ? 'current' : ''} onClick={() => go('review')}><ChartNoAxesColumnIncreasing size={17} />回顾</button>
    <button aria-label="打开记账" onClick={() => go('finance')}><NeatIcon name="wallet" size={17} />记账</button>
  </GlassNav>{onAdd && <button className="add-button" aria-label="新增事项" onClick={onAdd}><Plus size={25} /></button>}</footer>;
}
export function ToolLinks() {
  return <section className="tool-links" aria-label="更多学习工具">
    <button onClick={() => go('daily')}><span className="tool-symbol amber"><Code2 size={20} /></span><span><strong>每日一题</strong><small>记录力扣打卡</small></span></button>
    <button onClick={() => go('problems')}><span className="tool-symbol blue"><Code2 size={20} /></span><span><strong>数据结构 C 题单</strong><small>按模块刷完 C 语言练习</small></span></button>
    <button onClick={() => go('notes')}><span className="tool-symbol violet"><NotebookText size={20} /></span><span><strong>我的笔记</strong><small>计网、C 语言与 Web</small></span></button>
    <button onClick={() => go('usage')}><span className="tool-symbol mint"><Smartphone size={20} /></span><span><strong>手机使用报告</strong><small>看见今天的时间去向</small></span></button>
    <button onClick={() => go('settings')}><span className="tool-symbol gray"><Settings2 size={20} /></span><span><strong>同步与数据</strong><small>设备配对、备份和导出</small></span></button>
  </section>;
}
