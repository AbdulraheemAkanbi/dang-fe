import { cn } from "@/lib/cn";

const TONES = [
  "bg-brand-100 text-brand-700",
  "bg-pink-100 text-pink-700",
  "bg-amber-100 text-amber-700",
  "bg-emerald-100 text-emerald-700",
  "bg-sky-100 text-sky-700",
] as const;

const initials = (name: string): string =>
  name
    .replace(/\(.*?\)/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

const tone = (name: string): string => {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % TONES.length;
  return TONES[h] ?? TONES[0];
};

interface PersonAvatarProps {
  name: string;
  src?: string;
  size?: number;
  className?: string;
}

export function PersonAvatar({
  name,
  src,
  size = 32,
  className,
}: PersonAvatarProps) {
  const style = {
    width: size,
    height: size,
    fontSize: Math.max(10, size * 0.36),
  };
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={src}
        alt={name}
        style={style}
        className={cn("shrink-0 rounded-full object-cover", className)}
      />
    );
  }
  return (
    <span
      aria-label={name}
      style={style}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold",
        tone(name),
        className
      )}
    >
      {initials(name)}
    </span>
  );
}

export function AvatarStack({
  people,
  size = 24,
  max = 3,
}: {
  people: { name: string; avatarUrl?: string }[];
  size?: number;
  max?: number;
}) {
  return (
    <span className="flex -space-x-2">
      {people.slice(0, max).map((p) => (
        <PersonAvatar
          key={p.name}
          name={p.name}
          src={p.avatarUrl}
          size={size}
          className="ring-2 ring-white/80"
        />
      ))}
    </span>
  );
}
