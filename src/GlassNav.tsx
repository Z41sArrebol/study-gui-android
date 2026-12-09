import { useLayoutEffect, useRef, type ReactNode } from 'react';

const previousIndexByGroup = new Map<string, number>();

/**
 * Liquid Glass 风格的分段导航：一枚镜片停在当前项背后，切换时先化开成透明玻璃，
 * 滑过中间的选项，再在新位置收拢成白色高亮。
 */
export default function GlassNav({ children, ...rest }: { children: ReactNode } & Omit<React.HTMLAttributes<HTMLElement>, 'children'>) {
  const nav = useRef<HTMLElement>(null);
  const lens = useRef<HTMLSpanElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const activeIndex = useRef<number | null>(null);
  const group = String(rest['aria-label'] ?? 'navigation');

  useLayoutEffect(() => {
    const place = (animate = true) => {
      const buttons = Array.from(nav.current?.querySelectorAll('button') ?? []);
      const index = Math.max(0, buttons.findIndex(button => button.getAttribute('aria-current') === 'page'));
      const target = buttons[index];
      if (!target || !lens.current || !nav.current) return;
      const next = { left: target.offsetLeft, width: target.offsetWidth };
      const remembered = activeIndex.current ?? previousIndexByGroup.get(group);
      const previous = remembered === undefined ? null : buttons[Math.min(remembered, buttons.length - 1)];
      const moving = animate && previous !== undefined && previous !== null && previous !== target;
      timers.current.forEach(clearTimeout);
      timers.current = [];
      lens.current.style.transition = 'none';
      if (moving && previous) {
        lens.current.style.left = `${previous.offsetLeft}px`;
        lens.current.style.width = `${previous.offsetWidth}px`;
      }
      const commit = () => {
        if (!lens.current || !nav.current) return;
        if (moving) nav.current.dataset.moving = 'true';
        else delete nav.current.dataset.moving;
        lens.current.style.transition = '';
        lens.current.style.left = `${next.left}px`;
        lens.current.style.width = `${next.width}px`;
      };
      if (moving) requestAnimationFrame(() => requestAnimationFrame(commit));
      else commit();
      if (moving) {
        timers.current.push(setTimeout(() => { if (nav.current) delete nav.current.dataset.moving; }, 360));
      }
      activeIndex.current = index;
      previousIndexByGroup.set(group, index);
    };
    place(true);
    const observer = new MutationObserver(() => place(true));
    if (nav.current) observer.observe(nav.current, { attributes: true, subtree: true, attributeFilter: ['aria-current'] });
    const resize = () => place(false);
    window.addEventListener('resize', resize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resize);
      timers.current.forEach(clearTimeout);
    };
  }, [group]);

  return <nav {...rest} ref={nav} className={`glass-tabs ${rest.className ?? ''}`}>
    <span ref={lens} className="glass-lens" aria-hidden="true"/>
    {children}
  </nav>;
}
