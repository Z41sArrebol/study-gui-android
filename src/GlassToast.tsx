import { useEffect, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';

type ToastTone = 'neutral' | 'success' | 'error';

type Props = {
  message: string;
  tone?: ToastTone;
  action?: string;
  onAction?: () => void;
  onDismiss: () => void;
  duration?: number;
  className?: string;
};

export default function GlassToast({
  message,
  tone = 'neutral',
  action,
  onAction,
  onDismiss,
  duration = 5000,
  className = '',
}: Props) {
  const [leaving, setLeaving] = useState(false);
  const dismissRef = useRef(onDismiss);
  const Icon = tone === 'error' ? CircleAlert : tone === 'success' ? CircleCheck : Info;

  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    setLeaving(false);
    const leaveTimer = setTimeout(() => setLeaving(true), duration);
    const removeTimer = setTimeout(() => dismissRef.current(), duration + 240);
    return () => {
      clearTimeout(leaveTimer);
      clearTimeout(removeTimer);
    };
  }, [message, tone, duration]);

  if (!message) return null;

  return (
    <div
      className={`glass-toast tone-${tone} ${leaving ? 'is-leaving' : ''} ${className}`.trim()}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
    >
      <span className="glass-toast-icon" aria-hidden="true">
        <Icon size={17} strokeWidth={1.8} />
      </span>
      <span className="glass-toast-message">{message}</span>
      {action && (
        <button
          type="button"
          className="glass-toast-action"
          onClick={() => {
            onAction?.();
            onDismiss();
          }}
        >
          {action}
        </button>
      )}
      <button type="button" className="glass-toast-close" aria-label="关闭提示" onClick={onDismiss}>
        <X size={14} />
      </button>
    </div>
  );
}
