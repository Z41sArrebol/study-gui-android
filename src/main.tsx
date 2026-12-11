import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import { importSeedOnce } from './seed';
import './glass.css';
import Today from './Today';
import Courses from './Courses';
import CourseDetail, { type CourseId } from './CourseDetail';
import { isInvalidCourseRoute, parseCourseRoute } from './courseRoute';
import { closeTopOverlay, forgetFinanceEdit, go, goBack, MainNav, rememberRoute, type Page } from './Workspace';
import { withViewTransition, type TransitionDirection } from './viewTransition';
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
const CalendarDemo = lazy(() => import('./CalendarDemo'));

importSeedOnce();
if ((window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()) {
  document.documentElement.classList.add('is-native');
}
const mainTabs: Page[] = ['today', 'courses', 'review', 'finance'];
const pageDepth: Record<Page, number> = {
  today: 0,
  courses: 0,
  review: 0,
  finance: 0,
  'course-detail': 1,
  'calendar-demo': 1,
  tools: 1,
  daily: 2,
  problems: 2,
  notes: 2,
  usage: 2,
  settings: 2,
  note: 3,
};

function routeDirection(prev: Page, next: Page): TransitionDirection {
  if (prev === next) return 'default';
  const prevIdx = mainTabs.indexOf(prev);
  const nextIdx = mainTabs.indexOf(next);
  if (prevIdx >= 0 && nextIdx >= 0) return nextIdx > prevIdx ? 'forward' : 'backward';
  if (pageDepth[next] > pageDepth[prev]) return 'forward';
  if (pageDepth[next] < pageDepth[prev]) return 'backward';
  return 'default';
}

function getPage(): Page {
  const hash = location.hash.slice(1);
  if (hash.startsWith('finance')) return 'finance';
  if (hash.startsWith('course/')) return 'course-detail';
  if (hash === 'courses') return 'courses';
  if (['review', 'daily', 'problems', 'notes', 'usage', 'settings', 'tools', 'calendar-demo'].includes(hash)) return hash as Page;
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
  const [invalidCourse, setInvalidCourse] = useState(() => isInvalidCourseRoute(location.hash.slice(1)));
  pageRef.current = page;
  useLayoutEffect(() => {
    // 冷启动直接落在非法课程地址时，初始化阶段就回退，避免留下空白详情页。
    if (isInvalidCourseRoute(location.hash.slice(1))) {
      setInvalidCourse(true);
      rememberRoute('courses');
      location.hash = 'courses';
    }
  }, []);
  useLayoutEffect(() => {
    const navigate = () => {
      let hash = location.hash;
      // 拦截非法课程路由，回退课程列表并提示，避免空白崩溃页。
      if (isInvalidCourseRoute(hash.slice(1))) {
        setInvalidCourse(true);
        rememberRoute('courses');
        location.hash = 'courses';
        return;
      }
      rememberRoute(hash.slice(1));
      const next = { page: getPage(), hash };
      const update = () => setRoute(next);
      // 记账子页由 Finance 自己播放一次过渡，主路由只同步地址，避免同一跳转触发两次。
      if (pageRef.current === 'finance' && next.page === 'finance') update();
      else withViewTransition(update, routeDirection(pageRef.current, next.page));
    };
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  useLayoutEffect(() => { document.title = page === 'calendar-demo' ? 'GlassCalendar Demo' : `${({ today: '今日', courses: '课程', 'course-detail': '课程详情', review: '回顾', finance: '记账', daily: '每日一题', problems: 'C 题单', notes: '笔记', note: '阅读笔记', usage: '使用报告', settings: '同步与数据', tools: '学习工具', 'calendar-demo': 'GlassCalendar' } as const)[page]} · 学习台`; }, [page]);
  useLayoutEffect(() => {
    let exitDeadline = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const listener = CapacitorApp.addListener('backButton', () => {
      // 1. 先关最顶层浮层（GlassMenu / 选择器 / 笔记目录等）。
      if (closeTopOverlay()) return;
      // 2. 再关最顶层原生 dialog。
      const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
      if (dialogs.length) {
        dialogs[dialogs.length - 1].close();
        return;
      }
      // 3. 站内逐层返回。
      if (location.hash) {
        goBack('today');
        return;
      }
      // 4. 仅在今日页触发 2 秒内双击退出。
      if (Date.now() < exitDeadline) {
        void CapacitorApp.exitApp();
        return;
      }
      exitDeadline = Date.now() + 2000;
      clearTimeout(timer);
      setExitNotice(true);
      timer = setTimeout(() => setExitNotice(false), 2200);
    });
    return () => { void listener.then(handle => handle.remove()); clearTimeout(timer); };
  }, []);
  const detail = route.hash.startsWith('#course/') ? parseCourseRoute(route.hash.slice(1)) : null;
  const labels: Record<Page, string> = { today: '今日页', courses: '课程主界面', 'course-detail': '课程详情', review: '学习回顾', finance: '个人记账', daily: '每日一题', problems: '数据结构 C 题单', notes: '我的笔记', note: '笔记阅读', usage: '手机使用报告', settings: '同步与数据', tools: '学习工具', 'calendar-demo': 'GlassCalendar Demo' };
  const coursePage = page === 'courses' || page === 'course-detail';
  return <main className="preview">
    {page !== 'calendar-demo' && <div className="preview-label">学习台 <span>{labels[page]} · 本机预览</span></div>}
    <section className={`app ${coursePage ? 'courses-app' : page === 'finance' ? 'finance-app' : ''}`} aria-label={page === 'calendar-demo' ? 'GlassCalendar Demo' : `学习台${labels[page]}`}>
      <Suspense fallback={<PageSkeleton/>}>
      {page === 'today' ? <Today/> :
        page === 'courses' ? <><Courses/><MainNav current="courses"/></> :
        page === 'course-detail' ? detail?.courseId && <CourseDetail courseId={detail.courseId} lessonId={detail.lessonId} onBack={() => go('courses')}/> :
        page === 'review' ? <Review/> :
        page === 'finance' ? <Finance onBack={() => { forgetFinanceEdit(); go('today'); }}/> :
        page === 'daily' ? <Daily/> :
        page === 'problems' ? <Problems/> :
        page === 'notes' || page === 'note' ? <Notes noteId={page === 'note' ? route.hash.slice(6) : ''}/> :
        page === 'tools' ? <Tools/> :
        page === 'calendar-demo' ? <CalendarDemo/> :
        page === 'usage' ? <Usage/> : <Settings/>}
      </Suspense>
      {exitNotice && <GlassToast message="再按一次退出学习台" onDismiss={() => setExitNotice(false)}/>}
      {invalidCourse && <GlassToast message="没有找到这门课程，已回到课程列表。" tone="error" onDismiss={() => setInvalidCourse(false)}/>}
    </section>
  </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
