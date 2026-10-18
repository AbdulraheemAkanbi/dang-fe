interface MembersEmptyStateProps {
  /** Which list is empty — drives the copy. */
  kind: "members" | "moderators";
}

const COPY = {
  members: {
    title: "No members yet",
    body: "This Space is ready to go! Add members to bring people together, start conversations, and build an active community.",
  },
  moderators: {
    title: "No moderators yet",
    body: "Keep this Space organised and welcoming. Assign moderators to help manage conversations, support members, and maintain community guidelines.",
  },
} as const;

export function MembersEmptyState({ kind }: MembersEmptyStateProps) {
  const { title, body } = COPY[kind];
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-6 py-14 text-center">
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <p className="mt-2 text-xs leading-relaxed text-ink-muted">{body}</p>
    </div>
  );
}
