import { flushSync } from 'react-dom';

export type TransitionDirection = 'default' | 'forward' | 'backward';

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { finished: Promise<void> };
};

/** 路由切换统一走浏览器视图过渡；旧内核按方向做平移渐入。 */
export function withViewTransition(update: () => void, direction: TransitionDirection = 'default') {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const viewDocument = document as ViewTransitionDocument;
  if (viewDocument.startViewTransition && !reduced) {
    document.documentElement.dataset.navDir = direction;
    const transition = viewDocument.startViewTransition(() => flushSync(update));
    // 转场期间给根元素标记，CSS 会临时降低高半径 backdrop-filter，避免中低端设备掉帧。
    document.documentElement.dataset.transitioning = 'true';
    transition.finished.finally(() => {
      delete document.documentElement.dataset.transitioning;
      delete document.documentElement.dataset.navDir;
    });
    return;
  }
  update();
  const app = document.querySelector('.app');
  if (!app || reduced) return;
  const fallbackClass = direction === 'forward'
    ? 'route-fallback-forward'
    : direction === 'backward'
      ? 'route-fallback-backward'
      : 'route-fallback';
  app.classList.remove('route-fallback', 'route-fallback-forward', 'route-fallback-backward');
  void app.getBoundingClientRect();
  app.classList.add(fallbackClass);
}
