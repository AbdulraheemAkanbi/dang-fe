import type { ComponentType } from 'react';
import { create } from 'zustand';
import { createId } from "@/lib/id";

export type ToastTone = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
  /** Replaces the tone's default icon (keeps the tone's colours). */
  icon?: ComponentType<{ className?: string }>;
  /** Optional inline action, e.g. "Undo". Clicking it also dismisses the toast. */
  action?: { label: string; onClick: () => void };
}

interface ToastState {
  toasts: Toast[];
  push: (toast: Omit<Toast, 'id'>) => void;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push: (toast) => {
    const id = createId();
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
    // Toasts with an action stay a little longer so there's time to use it.
    setTimeout(() => get().dismiss(id), toast.action ? 8000 : 4500);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
