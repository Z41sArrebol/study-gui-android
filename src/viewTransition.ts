import { flushSync } from 'react-dom';

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { finished: Promise<void> };
};

/** 路由切换统一走浏览器视图过渡；旧内核只做透明度渐入。 */
export function withViewTransition(update: () => void) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const viewDocument = document as ViewTransitionDocument;
  if (viewDocument.startViewTransition && !reduced) {
    viewDocument.startViewTransition(() => flushSync(update));
    return;
  }
  update();
  const app = document.querySelector('.app');
  if (!app || reduced) return;
  app.classList.remove('route-fallback');
  void app.getBoundingClientRect();
  app.classList.add('route-fallback');
}
