import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import { importSeedOnce } from './seed';
import './glass.css';
import Today from './Today';
import Courses from './Courses';
import CourseDetail, { type CourseId } from './CourseDetail';
import { go, MainNav, type Page } from './Workspace';
import { withViewTransition } from './viewTransition';
import { App as CapacitorApp } from '@capacitor/app';
import GlassToast from './GlassToast';
const Finance = lazy(() => import('./Finance'));
const Review = lazy(() => import('./Review'));
const Daily = lazy(() => import('./Daily'));
const Problems = lazy(() => import('./Problems'));
const Notes = lazy(() => import('./Notes'));
const Usage = lazy(() => import('./Usage'));
const Settings = lazy(() => import('./Settings'));
const Tools = lazy(() => import('./Tools'));

importSeedOnce();
function getPage(): Page {
  const hash = location.hash.slice(1);
  if (hash.startsWith('finance')) return 'finance';
  if (hash.startsWith('course/')) return 'course-detail';
  if (hash === 'courses') return 'courses';
  if (['review', 'daily', 'problems', 'notes', 'usage', 'settings', 'tools'].includes(hash)) return hash as Page;
  if (hash.startsWith('note/')) return 'note';
  return 'today';
}
/** 每页一份骨架，模板在 index.html 里与启动骨架共用，避免两处结构漂移。 */
function PageSkeleton() {
  const route = location.hash.slice(1);
  const templates = Array.from(document.querySelectorAll<HTMLTemplateElement>('template[data-route]'));
  const exact = templates.find(item => item.dataset.route === route);
  const prefix = templates.filter(item => route.startsWith(`${item.dataset.route}/`)).sort((a, b) => b.dataset.route!.length - a.dataset.route!.length)[0];
  const template = exact ?? prefix ?? document.querySelector<HTMLTemplateElement>('#sk-today');
  // 已经在 .app 里，外框由它提供，这里只铺内容占位。
  return <div className="sk-host" aria-hidden="true" dangerouslySetInnerHTML={{ __html: template?.innerHTML ?? '' }}/>;
}
function App() {
  const [route, setRoute] = useState(() => ({ page: getPage(), hash: location.hash }));
  const pageRef = useRef(route.page);
  const page = route.page;
  const [exitNotice, setExitNotice] = useState(false);
  pageRef.current = page;
  useLayoutEffect(() => {
    const navigate = () => {
      const next = { page: getPage(), hash: location.hash };
      const update = () => setRoute(next);
      // 记账子页由 Finance 自己播放一次过渡，主路由只同步地址，避免同一跳转触发两次。
      if (pageRef.current === 'finance' && next.page === 'finance') update();
      else withViewTransition(update);
    };
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  useLayoutEffect(() => { document.title = `${({ today: '今日', courses: '课程', 'course-detail': '课程详情', review: '回顾', finance: '记账', daily: '每日一题', problems: 'C 题单', notes: '笔记', note: '阅读笔记', usage: '使用报告', settings: '同步与数据', tools: '学习工具' } as const)[page]} · 学习台`; }, [page]);
  useLayoutEffect(() => {
    let exitDeadline = 0;
    let timer: ReturnType<typeof setTimeout>;
    const listener = CapacitorApp.addListener('backButton', () => {
      const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
      if (dialogs.length) {
        dialogs[dialogs.length - 1].close();
        return;
      }
      if (location.hash) {
        go('today');
        return;
      }
      if (Date.now() < exitDeadline) {
        void CapacitorApp.exitApp();
        return;
      }
      exitDeadline = Date.now() + 2000;
      setExitNotice(true);
      timer = setTimeout(() => setExitNotice(false), 2200);
    });
    return () => { void listener.then(handle => handle.remove()); clearTimeout(timer); };
  }, []);
  const detailCourse = route.hash.startsWith('#course/') ? route.hash.slice(8) : '';
  const labels: Record<Page, string> = { today: '今日页', courses: '课程主界面', 'course-detail': '课程详情', review: '学习回顾', finance: '个人记账', daily: '每日一题', problems: '数据结构 C 题单', notes: '我的笔记', note: '笔记阅读', usage: '手机使用报告', settings: '同步与数据', tools: '学习工具' };
  const coursePage = page === 'courses' || page === 'course-detail';
  return <main className="preview">
    <div className="preview-label">学习台 <span>{labels[page]} · 本机预览</span></div>
    <section className={`app ${coursePage ? 'courses-app' : page === 'finance' ? 'finance-app' : ''}`} aria-label={`学习台${labels[page]}`}>
      <Suspense fallback={<PageSkeleton/>}>
      {page === 'today' ? <Today/> :
        page === 'courses' ? <><Courses onBack={() => go('today')}/><MainNav current="courses"/></> :
        page === 'course-detail' ? <CourseDetail courseId={detailCourse as CourseId} onBack={() => go('courses')}/> :
        page === 'review' ? <Review/> :
        page === 'finance' ? <Finance onBack={() => go('today')}/> :
        page === 'daily' ? <Daily/> :
        page === 'problems' ? <Problems/> :
        page === 'notes' || page === 'note' ? <Notes noteId={page === 'note' ? route.hash.slice(6) : ''}/> :
        page === 'tools' ? <Tools/> :
        page === 'usage' ? <Usage/> : <Settings/>}
      </Suspense>
      {exitNotice && <GlassToast message="再按一次退出学习台" onDismiss={() => setExitNotice(false)}/>}
    </section>
  </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
