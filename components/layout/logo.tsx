import Image from "next/image";
import { cn } from "@/lib/cn";

export function Logo({ className }: { className?: string }) {
  return (
    <Image
      src="/dang-logo 1.png"
      alt="Dang Logo"
      width={160}
      height={60}
      className={cn("h-auto w-auto", className)}
      priority
    />
  );
}
