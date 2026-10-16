import { cva } from 'class-variance-authority';
import { formatPercent } from '@/lib/format';

export type SegmentTone = 'brand' | 'warning' | 'neutral';

export interface ProgressSegment {
  id: string;
  label: string;
  /** Percentage points; segments are expected to sum to 100. */
  value: number;
  tone: SegmentTone;
}

const fill = cva('', {
  variants: { tone: { brand: 'bg-brand-500', warning: 'bg-warning', neutral: 'bg-gray-300' } },
});

export function ProgressBreakdown({ segments }: { segments: readonly ProgressSegment[] }) {
  return (
    <div>
      <div
        role="img"
        aria-label={segments.map((s) => `${s.label} ${s.value}%`).join(', ')}
        className="flex h-3 gap-0.5 overflow-hidden rounded-sm"
      >
        {segments.map((s) => (
          <span key={s.id} className={fill({ tone: s.tone })} style={{ width: `${s.value}%` }} />
        ))}
      </div>
      <ul className="mt-6 space-y-3.5">
        {segments.map((s) => (
          <li key={s.id} className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2.5 text-ink-muted">
              <span aria-hidden className={`size-2 rounded-full ${fill({ tone: s.tone })}`} />
              {s.label}
            </span>
            <span className="font-medium text-ink">{formatPercent(s.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
