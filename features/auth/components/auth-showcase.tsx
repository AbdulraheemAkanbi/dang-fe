import Image from "next/image";
import { Fragment, type ReactNode } from "react";
import { Logo } from "@/components/layout/logo";
import { cn } from "@/lib/cn";

/** Subtle wavy-line texture laid over both panel colours. */
const WAVES = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='16' viewBox='0 0 120 16'%3E%3Cpath d='M0 8 Q15 0 30 8 T60 8 T90 8 T120 8' fill='none' stroke='white' stroke-opacity='0.09' stroke-width='1.4'/%3E%3C/svg%3E")`;

/** Mosaic rows. Odd rows are nudged left so the tiles stagger like the design. */
export const SIGN_IN_MOSAIC: readonly (readonly string[])[] = [
  ["signin-image-1.png", "signin-image-2.png", "signin-image-3.png"],
  ["signin-image-10.png", "signin-image-5.png", "signin-image-6.png", "signin-image-7.png"],
  ["signin-image-8.jpg", "signin-image-8.png", "signin-image-9.jpg"],
  ["signin-image-4.png", "signin-image-11.jpg", "signin-image-12.jpg", "signin-image-13.jpg"],
];

export const RESET_MOSAIC: readonly (readonly string[])[] = [
  ["signin-image-1.png", "signin-image-3.png", "signin-image-14.png"],
  ["signin-image-15.png", "signin-image-16.png", "signin-image-7.png", "signin-image-6.png"],
  ["signin-image-8.jpg", "signin-image-18.jpg", "signin-image-9.jpg"],
  ["signin-image-17.jpg", "signin-image-11.jpg", "signin-image-12.jpg", "signin-image-13.jpg"],
];

/** Renders "DANG" (or any `highlight`) inside the black pill used across every headline. */
function Headline({ text, highlight = "DANG" }: { text: string; highlight?: string }) {
  const parts = text.split(highlight);
  return (
    <h2 className="mx-auto max-w-[460px] text-balance text-center font-heading text-[clamp(1.6rem,2.6vw,2.4rem)] font-medium leading-[1.35] text-white">
      {parts.map((part, i) => (
        <Fragment key={i}>
          {part}
          {i < parts.length - 1 && (
            <span className="mx-1 inline-block rounded-lg bg-black px-2.5 py-0.5 font-bold italic leading-tight tracking-wide">
              {highlight}
            </span>
          )}
        </Fragment>
      ))}
    </h2>
  );
}

function PanelFrame({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div
      className={cn("relative flex h-full flex-col overflow-hidden", className)}
      style={{ backgroundImage: WAVES, backgroundSize: "120px 16px" }}
    >
      {children}
    </div>
  );
}

export function MosaicPanel({ headline, rows }: { headline: string; rows: readonly (readonly string[])[] }) {
  return (
    <PanelFrame className="bg-[#6fa3dd]">
      <div className="px-10 pb-10 pt-[12vh]">
        <Headline text={headline} />
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 pb-3">
        {rows.map((row, r) => (
          <div
            key={r}
            className={cn("flex min-h-0 flex-1 gap-3", r % 2 === 1 ? "-ml-[16%]" : "ml-0")}
          >
            {row.map((file, i) => (
              <div
                key={`${file}-${i}`}
                className="relative w-[36%] shrink-0 overflow-hidden rounded-xl border-4 border-white bg-white/30"
              >
                <Image
                  src={`/images/${file}`}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 18vw, 0px"
                  loading="eager"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    </PanelFrame>
  );
}

export function StampPanel({ headline }: { headline: string }) {
  return (
    <PanelFrame className="bg-[#17663f]">
      <div className="px-10 pb-8 pt-[12vh]">
        <Headline text={headline} />
      </div>
      {/* Size container: the stamp keeps its 643.73×679.22 design size and scales down to fit. */}
      <div className="flex min-h-0 flex-1 items-start justify-center px-6 pb-6 [container-type:size]">
        <div className="auth-stamp relative aspect-[643.73/679.22] w-[min(643.73px,100cqw,calc(100cqh*643.73/679.22))] bg-[#f47b20]">
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              backgroundImage:
                "radial-gradient(circle at 20% 30%, rgb(255 160 60 / 0.55) 0 18%, transparent 19%), radial-gradient(circle at 85% 20%, rgb(230 100 10 / 0.5) 0 22%, transparent 23%), radial-gradient(circle at 70% 75%, rgb(255 150 50 / 0.45) 0 26%, transparent 27%)",
            }}
          />
          <Logo size="md" tone="white" className="absolute left-6 top-6 z-10" />
          <Image
            src="/images/forgot-pwd.png"
            alt="Five smiling DANG members posing together"
            fill
            sizes="(min-width: 1024px) 644px, 0px"
            className="object-contain object-bottom pt-14"
            priority
          />
        </div>
      </div>
    </PanelFrame>
  );
}
