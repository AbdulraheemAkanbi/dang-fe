import { cn } from '@/lib/cn';

interface AvatarProps {
  name: string;
  src?: string | undefined;
  className?: string;
  online?: boolean;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

export function Avatar({ name, src, className, online }: AvatarProps) {
  return (
    <span className={cn('relative inline-flex size-10 shrink-0', className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="size-full rounded-full object-cover" />
      ) : (
        <span
          aria-label={name}
          className="flex size-full items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700"
        >
          {initials(name)}
        </span>
      )}
      {online && (
        <span className="absolute bottom-0 right-0 size-2.5 rounded-full border-2 border-white bg-success-accent" />
      )}
    </span>
  );
}
