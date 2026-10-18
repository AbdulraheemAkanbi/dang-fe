import Image from "next/image";
import { cn } from "@/lib/cn";

const SIZES = {
  sm: "h-6",
  md: "h-8",
  lg: "h-10",
} as const;

interface LogoProps {
  size?: keyof typeof SIZES;
  /** `white` knocks the wordmark out for coloured backgrounds. */
  tone?: "default" | "white";
  className?: string;
}

/**
 * The source PNG is only 60×20, so it is rendered unoptimised (no resampling) at a
 * fixed height. Swap in a high-res or SVG export to keep it crisp on retina screens.
 */
export function Logo({ size = "md", tone = "default", className }: LogoProps) {
  return (
    <Image
      src="/dang-logo 1.png"
      alt="Dang!"
      width={60}
      height={20}
      unoptimized
      priority
      className={cn(
        "w-auto select-none",
        SIZES[size],
        tone === "white" && "brightness-0 invert",
        className
      )}
    />
  );
}
