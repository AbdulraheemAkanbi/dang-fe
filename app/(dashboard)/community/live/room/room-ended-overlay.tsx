import { Radio } from "lucide-react";
import Link from "next/link";

export function RoomEndedOverlay({ spaceId }: { spaceId: string }) {
  return (
    <div
      role="alertdialog"
      aria-modal
      aria-labelledby="room-ended-title"
      className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/55 px-6 text-center backdrop-blur-md"
    >
      <span className="flex size-20 items-center justify-center rounded-full bg-white text-[#5B3FE0] ring-4 ring-[#5B3FE0]/30">
        <Radio className="size-9" aria-hidden />
      </span>
      <h2
        id="room-ended-title"
        className="mt-5 text-base font-medium text-white"
      >
        This live room has ended
      </h2>
      <p className="mt-1 text-sm text-white/80">
        Thanks for joining the conversation
      </p>
      <Link
        href={`/community/spaces/${spaceId}/live-sessions`}
        className="mt-6 inline-flex h-11 items-center rounded-full bg-[#5B4BE0] px-7 text-sm font-medium text-white hover:bg-[#4F3FD6]"
      >
        Back to space
      </Link>
    </div>
  );
}
