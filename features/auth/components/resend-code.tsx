"use client";

import { useEffect, useState } from "react";
import { errorMessage } from "@/services";

const RESEND_AFTER_SECONDS = 45;

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

interface ResendCodeProps {
  onResend: () => Promise<unknown>;
  label?: string;
  action?: string;
}

/** "Didn't receive code. Resend Code    00:45" — the link unlocks when the countdown ends. */
export function ResendCode({ onResend, label = "Didn’t receive code.", action = "Resend Code" }: ResendCodeProps) {
  const [remaining, setRemaining] = useState(RESEND_AFTER_SECONDS);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (remaining <= 0) return;
    const id = setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => clearTimeout(id);
  }, [remaining]);

  const resend = async () => {
    setSending(true);
    setNotice(null);
    try {
      await onResend();
      setNotice("A new code is on its way.");
      setRemaining(RESEND_AFTER_SECONDS);
    } catch (e) {
      setNotice(errorMessage(e, "Couldn’t send it again. Try again."));
    } finally {
      setSending(false);
    }
  };

  const locked = remaining > 0 || sending;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-3 text-xs text-ink-subtle">
        <p>
          {label}{" "}
          <button
            type="button"
            onClick={resend}
            disabled={locked}
            className="font-medium text-brand-700 underline underline-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {sending ? "Sending…" : action}
          </button>
        </p>
        <span aria-live="off" className="tabular-nums text-danger">
          {formatClock(remaining)}
        </span>
      </div>
      {notice && (
        <p aria-live="polite" className="text-xs text-ink-muted">
          {notice}
        </p>
      )}
    </div>
  );
}
