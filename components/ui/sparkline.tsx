interface SparklineProps {
  values: readonly number[];
  color: string;
  width?: number;
  height?: number;
}

/** Tiny dependency-free trend line. Decorative: the number next to it carries the meaning. */
export function Sparkline({
  values,
  color,
  width = 124,
  height = 36,
}: SparklineProps) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pad = 3;
  const points = values.map((v, i) => ({
    x: (i / (values.length - 1)) * width,
    y: pad + (1 - (v - min) / span) * (height - pad * 2),
  }));
  const path = points.reduce((d, p, i) => {
    const prev = points[i - 1];
    if (!prev) return `M ${p.x} ${p.y}`;
    const midX = (prev.x + p.x) / 2;
    return `${d} C ${midX} ${prev.y}, ${midX} ${p.y}, ${p.x} ${p.y}`;
  }, "");
  return (
    <svg
      aria-hidden
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
    >
      <path d={path} stroke={color} strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}
