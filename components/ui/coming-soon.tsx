import { Construction } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card } from './card';

export function ComingSoon({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-brand-50 text-brand-500">
        <Construction className="size-6" aria-hidden />
      </span>
      <h2 className="text-lg font-medium">{title}</h2>
      <p className="max-w-md text-sm text-ink-muted">{description}</p>
      {action}
    </Card>
  );
}
