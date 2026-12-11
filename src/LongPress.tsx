import { useEffect, useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { X } from 'lucide-react';
import { registerOverlayCloser } from './Workspace';
import './long-press.css';

export function useLongPress(onLongPress: () => void) {
  const callback = useRef(onLongPress);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const point = useRef({ x: 0, y: 0 });
  const suppressClick = useRef(false);
  callback.current = onLongPress;

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function cancel() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }

  return {
    onPointerDown(event: ReactPointerEvent<HTMLElement>) {
      if (event.button !== 0) return;
      cancel();
      suppressClick.current = false;
      point.current = { x: event.clientX, y: event.clientY };
      timer.current = setTimeout(() => {
        timer.current = null;
        suppressClick.current = true;
        callback.current();
      }, 500);
    },
    onPointerMove(event: ReactPointerEvent<HTMLElement>) {
      if (Math.hypot(event.clientX - point.current.x, event.clientY - point.current.y) > 10) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onClickCapture(event: ReactMouseEvent<HTMLElement>) {
      if (!suppressClick.current) return;
      event.preventDefault();
      event.stopPropagation();
      suppressClick.current = false;
    },
    onContextMenu(event: ReactMouseEvent<HTMLElement>) { event.preventDefault(); },
  };
}

export type GlassMenuAction = {
  label: string;
  onSelect: () => void;
  active?: boolean;
  danger?: boolean;
};

export function GlassMenu({ title, description, children, actions, onClose }: {
  title: string;
  description?: string;
  children?: React.ReactNode;
  actions: GlassMenuAction[];
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    const unregister = registerOverlayCloser(() => closeRef.current());
    return () => { unregister(); dialog?.close(); };
  }, []);

  return <dialog ref={dialogRef} className="glass-menu" aria-label={title} onCancel={onClose} onClose={onClose} onClick={event => { if (event.target === dialogRef.current) onClose(); }}>
    <div className="glass-menu-surface">
      <header><div><h2>{title}</h2>{description && <p>{description}</p>}</div><button type="button" aria-label="关闭详情" onClick={onClose}><X size={17}/></button></header>
      {children}
      <div className="glass-menu-actions">{actions.map(action => <button type="button" key={action.label} className={`${action.active ? 'active' : ''} ${action.danger ? 'danger' : ''}`} aria-pressed={action.active} onClick={() => { action.onSelect(); onClose(); }}>{action.label}{action.active && <span aria-hidden="true"/>}</button>)}</div>
    </div>
  </dialog>;
}
