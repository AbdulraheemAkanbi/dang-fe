'use client';

import { CheckCircle2, Clock, Info, XCircle, X } from 'lucide-react';
import { useToastStore, type ToastTone } from '@/stores/toast-store';

const ICONS: Record<ToastTone, typeof Info> = { success: CheckCircle2, error: XCircle, info: Info, warning: Clock };
const COLORS: Record<ToastTone, string> = {
  success: 'bg-success-soft text-success',
  error: 'bg-danger-soft text-danger',
  info: 'bg-brand-50 text-brand-500',
  warning: 'bg-[#f7e8dc] text-[#b5652b]',
};

export function Toaster() {
  const { toasts, dismiss } = useToastStore();
  return (
    <div aria-live="polite" className="fixed bottom-4 right-4 z-50 flex w-[360px] max-w-[calc(100vw-2rem)] flex-col gap-2">
      {toasts.map((t) => {
        const Icon = t.icon ?? ICONS[t.tone];
        return (
          <div key={t.id} role="status" className="flex items-center gap-3 rounded-xl border border-line bg-white p-3.5 shadow-lg">
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${COLORS[t.tone]}`}>
              <Icon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{t.title}</p>
              {t.description && <p className="mt-0.5 line-clamp-2 text-xs text-ink-muted">{t.description}</p>}
            </div>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action?.onClick();
                  dismiss(t.id);
                }}
                className="text-sm font-medium text-brand-500 hover:underline"
              >
                {t.action.label}
              </button>
            )}
            <button type="button" aria-label="Dismiss" onClick={() => dismiss(t.id)} className="text-ink-subtle hover:text-ink">
              <X className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
