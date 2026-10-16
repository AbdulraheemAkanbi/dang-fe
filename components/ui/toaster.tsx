'use client';

import { CheckCircle2, Info, XCircle, X } from 'lucide-react';
import { useToastStore, type ToastTone } from '@/stores/toast-store';

const ICONS: Record<ToastTone, typeof Info> = { success: CheckCircle2, error: XCircle, info: Info };
const COLORS: Record<ToastTone, string> = {
  success: 'text-success',
  error: 'text-danger',
  info: 'text-brand-500',
};

export function Toaster() {
  const { toasts, dismiss } = useToastStore();
  return (
    <div aria-live="polite" className="fixed bottom-4 right-4 z-50 flex w-80 flex-col gap-2">
      {toasts.map((t) => {
        const Icon = ICONS[t.tone];
        return (
          <div key={t.id} role="status" className="flex gap-3 rounded-xl border border-line bg-white p-4 shadow-lg">
            <Icon className={`mt-0.5 size-5 shrink-0 ${COLORS[t.tone]}`} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{t.title}</p>
              {t.description && <p className="mt-0.5 text-xs text-ink-muted">{t.description}</p>}
            </div>
            <button type="button" aria-label="Dismiss" onClick={() => dismiss(t.id)} className="text-ink-subtle hover:text-ink">
              <X className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
