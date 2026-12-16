"use client";

import { Archive, ArrowLeft, Award, Ban, Check, ChevronRight, CircleCheck, FileText, MessageCircle, Pencil, RotateCcw, Trash2, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PLANS } from "@/features/members/data/mock";
import { PlanBadge } from "@/features/members/components/shared";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/services/core/api-error";
import { directoryService } from "@/services/directory.service";
import { useToastStore } from "@/stores/toast-store";
import { useBusiness } from "../hooks/use-directory";
import type { Business } from "../types";
import { useBusinessActions } from "./business-dialogs";
import { BusinessStatusBadge, BusinessTile, dateShort, daysAgoLabel, firstName, STATE_LABEL, VerifiedTick, waitingDays } from "./shared";

function Section({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 className="text-[15px] font-medium">{title}</h2>
        {aside && <span className="text-xs text-ink-subtle">{aside}</span>}
      </div>
      <div className="px-5 py-4">{children}</div>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-6 border-b border-line py-3 text-sm first:pt-0 last:border-0 last:pb-0">
      <span className="text-ink-subtle">{label}</span>
      <span className="text-right font-medium text-ink">{children}</span>
    </div>
  );
}

function DecideRow({ icon, tile, title, description, danger, onClick }: { icon: ReactNode; tile: string; title: string; description: string; danger?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left hover:bg-surface-page">
      <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", tile)}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className={cn("block text-sm font-medium", danger ? "text-danger" : "text-ink")}>{title}</span>
        <span className="block text-xs text-ink-subtle">{description}</span>
      </span>
      <ChevronRight className="size-4 text-ink-subtle" aria-hidden />
    </button>
  );
}

function ProofItem({ label, value, note, ok = true, icon, action }: { label: string; value: string; note?: string; ok?: boolean; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface-page px-4 py-3">
      <div>
        <p className="text-xs text-ink-subtle">{label}</p>
        <p className="mt-0.5 text-sm font-medium text-ink">{value}</p>
      </div>
      <span className="flex items-center gap-3">
        {note && (
          <span className={cn("flex items-center gap-1.5 text-xs", ok ? "text-success" : "text-ink-subtle")}>
            {icon ?? (ok ? <CircleCheck className="size-3.5" aria-hidden /> : <TriangleAlert className="size-3.5" aria-hidden />)}
            {note}
          </span>
        )}
        {action}
      </span>
    </div>
  );
}

/** Opens the proof document through its 15-minute link. */
function OpenProof({ requestId }: { requestId: string }) {
  const toast = useToastStore((s) => s.push);
  const open = () => {
    // Open the tab now (inside the click) so pop-up blockers allow it, then point it at the link.
    const tab = window.open("about:blank", "_blank");
    directoryService
      .proofLink(requestId)
      .then((l) => {
        if (!l.url) throw new Error("The server didn’t send a link.");
        if (tab) tab.location.href = l.url;
        else window.open(l.url, "_blank", "noopener");
      })
      .catch((e) => {
        tab?.close();
        toast({ tone: "error", title: "Couldn’t open the document", description: errorMessage(e) });
      });
  };
  return (
    <button type="button" onClick={open} className="text-xs font-medium text-brand-500 hover:underline">
      Open
    </button>
  );
}

/** The card members see in the app. */
function PreviewCard({ b }: { b: Business }) {
  return (
    <div className="mx-auto w-full max-w-[360px] rounded-2xl p-5 text-white" style={{ background: b.color }}>
      <div className="flex items-center gap-3">
        <BusinessTile business={b} className="bg-black/20" />
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-medium">
            <span className="truncate">{b.name}</span> <VerifiedTick className="size-4 bg-white/25" />
          </p>
          <p className="text-xs text-white/75">{b.tagline || `${b.owner.name} · Owner`}</p>
        </div>
      </div>
      <p className="mt-4 text-sm text-white/90">{b.description}</p>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {b.services.map((s) => (
            <span key={s} className="rounded-full bg-white/20 px-2.5 py-1 text-xs">
              {s}
            </span>
          ))}
        </div>
        <span className="text-xs text-white/75">{b.city}</span>
      </div>
    </div>
  );
}

export function BusinessDetailScreen({ id, from }: { id: string; from: "verification" | "businesses" }) {
  const router = useRouter();
  const back = from === "verification" ? { href: "/directory/verification", label: "Back to Verification" } : { href: "/directory", label: "Back to Businesses" };
  const actions = useBusinessActions({ onDeleted: () => router.push(back.href) });
  const { data: b, isPending, isError, error } = useBusiness(id, from === "verification");

  const backLink = (
    <Link href={back.href} className="inline-flex items-center gap-2 text-sm font-medium text-ink hover:text-brand-500">
      <ArrowLeft className="size-4" aria-hidden /> {back.label}
    </Link>
  );
  if (isError)
    return (
      <div className="space-y-4">
        {backLink}
        <Card className="p-10 text-center text-sm text-ink-muted">{errorMessage(error) || "This business doesn’t exist or was deleted."}</Card>
      </div>
    );
  if (isPending || !b)
    return (
      <div className="space-y-6">
        {backLink}
        <Skeleton className="h-28 w-full rounded-card" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Skeleton className="h-96 rounded-card" />
          <Skeleton className="h-96 rounded-card" />
        </div>
      </div>
    );

  const v = b.verification;
  const deciding = Boolean(v && v.state !== "rejected" && v.id && from === "verification");
  // Opened from Businesses while a request is open: link to it instead of deciding here.
  const openRequest = from !== "verification" && v && v.state !== "rejected" && v.id ? v : undefined;
  const first = firstName(b.owner.name);
  const verifyIcon = <Check className="size-4" aria-hidden />;

  const headerButtons = deciding ? (
    <>
      <Button variant="outline" onClick={() => actions.start("reject", b)}>
        Reject
      </Button>
      <Button variant="outline" onClick={() => actions.start("changes", b)}>
        Ask for changes
      </Button>
      <Button variant="dark" leftIcon={verifyIcon} onClick={() => actions.start("verify", b)}>
        Verify
      </Button>
    </>
  ) : b.status === "archived" ? (
    <>
      <Button variant="outline-danger" leftIcon={<Trash2 className="size-4" aria-hidden />} onClick={() => actions.start("delete", b)}>
        Delete permanently
      </Button>
      <Button variant="dark" leftIcon={<RotateCcw className="size-4" aria-hidden />} onClick={() => actions.restore(b)}>
        Restore to the directory
      </Button>
    </>
  ) : b.status === "rejected" ? null : (
    <>
      <Button variant="outline" leftIcon={<MessageCircle className="size-4" aria-hidden />} onClick={() => actions.start("message", b)}>
        Message the owner
      </Button>
      {b.status === "verified" ? (
        <Button variant="outline" onClick={() => actions.start("untick", b)}>
          Remove the tick
        </Button>
      ) : openRequest ? (
        <Button variant="dark" leftIcon={verifyIcon} onClick={() => router.push(`/directory/${openRequest.id}?from=verification`)}>
          Check and verify
        </Button>
      ) : null}
    </>
  );

  return (
    <div className="space-y-6">
      {backLink}

      <Card className="flex flex-wrap items-start justify-between gap-4 p-5 sm:p-6">
        <div className="flex min-w-0 items-center gap-4">
          <BusinessTile business={b} className="size-14 rounded-xl text-2xl" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-subtle">
              {v && (from === "verification" || b.status === "rejected") ? (
                <Badge tone={v.state === "rejected" ? "danger" : "warning"} className="px-2 py-0.5">
                  {STATE_LABEL[v.state]}
                </Badge>
              ) : (
                <BusinessStatusBadge status={b.status} />
              )}
              {deciding && <span>Waiting {waitingDays(b, b.now)} {waitingDays(b, b.now) === 1 ? "day" : "days"}</span>}
            </div>
            <h1 className="mt-1.5 flex items-center gap-2 font-heading text-2xl font-medium">
              {b.name} {b.status === "verified" && <VerifiedTick />}
            </h1>
            <p className="mt-1 text-xs text-ink-muted">
              {v && from === "verification" ? v.checking : `Added ${daysAgoLabel(b.addedAt, b.now).toLowerCase()}`} · {b.industry} · {b.city}
            </p>
          </div>
        </div>
        {headerButtons && <div className="flex flex-wrap items-center gap-2">{headerButtons}</div>}
      </Card>

      {openRequest && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-warning-soft px-4 py-3 text-sm text-[#9a6b12]">
          <Pencil className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">
            {openRequest.state === "pending" ? "Waiting for verification" : "Sent back for changes"}: {openRequest.checking.toLowerCase()}.
          </span>
          <Link href={`/directory/${openRequest.id}?from=verification`} className="font-medium underline">
            Open the request
          </Link>
        </div>
      )}

      {v && (from === "verification" || v.state === "rejected") && v.state !== "pending" && v.note && (
        <div className={cn("flex gap-3 rounded-xl px-4 py-3 text-sm", v.state === "rejected" ? "bg-danger-soft text-danger" : "bg-warning-soft text-[#9a6b12]")}>
          {v.state === "rejected" ? <Ban className="mt-0.5 size-4 shrink-0" aria-hidden /> : <Pencil className="mt-0.5 size-4 shrink-0" aria-hidden />}
          <span>
            {v.state === "rejected" ? "Rejected" : `Sent back ${daysAgoLabel(v.closedAt ?? v.submittedAt, b.now).toLowerCase()}`}. {first} was told: “{v.note}”
          </span>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <Section title={v && from === "verification" ? "What she submitted" : "Details"}>
            <Row label="Business name">{b.name}</Row>
            <Row label="Owner">
              {b.owner.name} · {PLANS[b.owner.plan].name.replace("DANG", "Dang")}
            </Row>
            <Row label="Industry">{b.industry}</Row>
            <Row label="City">{[b.city, b.country].filter(Boolean).join(", ")}</Row>
            {b.services.length > 0 && <Row label="Services">{b.services.join(", ")}</Row>}
            {b.description && <Row label="Description">{b.description}</Row>}
            {b.website && <Row label="Website">{b.website}</Row>}
            {b.instagram && <Row label="Instagram">{b.instagram}</Row>}
            {b.phone && <Row label="Phone">{b.phone}</Row>}
            {b.whatsapp && <Row label="WhatsApp">{b.whatsapp}</Row>}
            {b.email && <Row label="Email">{b.email}</Row>}
            <Row label="Profile views">{b.views.toLocaleString()}</Row>
          </Section>

          {v && from === "verification" && (
            <Section title="Proof" aside="What you are checking">
              <div className="space-y-3">
                <ProofItem
                  label="CAC registration number"
                  value={v.cac ?? "Not given"}
                  note={v.cacChecked === undefined ? undefined : v.cacChecked ? "Checked against the public register" : "Not found on the public register"}
                  ok={v.cacChecked}
                />
                <ProofItem
                  label="Proof document"
                  value={v.proofFile ?? "Uploaded document"}
                  note={v.proofUploadedAt ? `Uploaded ${daysAgoLabel(v.proofUploadedAt, b.now).toLowerCase()}` : undefined}
                  ok={false}
                  icon={<FileText className="size-3.5" aria-hidden />}
                  action={<OpenProof requestId={v.id} />}
                />
                {v.ownerMatches !== undefined && (
                  <ProofItem label="Owner matches the account" value={b.owner.name} note={v.ownerMatches ? "Same name on the membership" : "Different name on the membership"} ok={v.ownerMatches} />
                )}
              </div>
            </Section>
          )}

          <Section title="How it will look" aside="The card members see">
            <PreviewCard b={b} />
          </Section>

          {b.history.length > 0 && (
            <Section title="Verification history">
              <ol className="space-y-3">
                {b.history.map((h) => (
                  <li key={h.id} className="flex gap-3 text-sm">
                    <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" />
                    <span className="min-w-0 flex-1">
                      <span className="font-medium text-ink">{h.label}</span>
                      {h.by && <span className="text-ink-subtle"> · {h.by}</span>}
                      {h.note && <span className="mt-0.5 block text-xs text-ink-muted">“{h.note}”</span>}
                    </span>
                    <span className="whitespace-nowrap text-xs text-ink-subtle">{dateShort(h.at)}</span>
                  </li>
                ))}
              </ol>
            </Section>
          )}
        </div>

        <div className="space-y-6">
          {deciding ? (
            <Section title="Decide">
              <div className="-mx-2 -my-1">
                <DecideRow icon={verifyIcon} tile="bg-success-soft text-success" title="Verify the business" description="Adds the tick and lists it in the directory" onClick={() => actions.start("verify", b)} />
                <DecideRow icon={<Pencil className="size-4" aria-hidden />} tile="bg-[#fdf0e3] text-[#c2701f]" title="Ask for changes" description="Tells her what to fix and sends it back" onClick={() => actions.start("changes", b)} />
                <DecideRow icon={<Ban className="size-4" aria-hidden />} tile="bg-danger-soft text-danger" title="Reject" description="Not listed. She is told why and can appeal once" danger onClick={() => actions.start("reject", b)} />
              </div>
            </Section>
          ) : b.status !== "rejected" ? (
            <Section title="Manage">
              <div className="-mx-2 -my-1">
                {b.status === "archived" ? (
                  <>
                    <DecideRow icon={<RotateCcw className="size-4" aria-hidden />} tile="bg-success-soft text-success" title="Restore to the directory" description="Comes back unverified until it is checked again" onClick={() => actions.restore(b)} />
                    <DecideRow icon={<Trash2 className="size-4" aria-hidden />} tile="bg-danger-soft text-danger" title="Delete permanently" description="Removes the profile from her account too" danger onClick={() => actions.start("delete", b)} />
                  </>
                ) : (
                  <>
                    <DecideRow icon={<MessageCircle className="size-4" aria-hidden />} tile="bg-brand-50 text-brand-500" title="Message the owner" description="A private message from the DANG team" onClick={() => actions.start("message", b)} />
                    {b.status === "verified" ? (
                      <DecideRow icon={<Award className="size-4" aria-hidden />} tile="bg-[#fdf0e3] text-[#c2701f]" title="Remove the tick" description="Stays listed as unverified, out of matching" onClick={() => actions.start("untick", b)} />
                    ) : openRequest ? (
                      <DecideRow icon={verifyIcon} tile="bg-success-soft text-success" title="Check and verify" description="Opens her verification request" onClick={() => router.push(`/directory/${openRequest.id}?from=verification`)} />
                    ) : null}
                    <DecideRow icon={<Archive className="size-4" aria-hidden />} tile="bg-[#fdf0e3] text-[#c2701f]" title="Archive" description="Out of the directory and search. Nothing is deleted" onClick={() => actions.start("archive", b)} />
                    <DecideRow icon={<Trash2 className="size-4" aria-hidden />} tile="bg-danger-soft text-danger" title="Delete permanently" description="Removes the profile from her account too" danger onClick={() => actions.start("delete", b)} />
                  </>
                )}
              </div>
            </Section>
          ) : null}

          <Section title="The owner">
            <div className="flex items-center gap-3">
              <Avatar name={b.owner.name} src={b.owner.avatarUrl} className="size-12" />
              <div>
                <p className="font-medium">{b.owner.name}</p>
                <p className="mt-1 flex items-center gap-2 text-xs text-ink-subtle">
                  <PlanBadge plan={b.owner.plan} />
                  {b.owner.since && `Since ${new Date(b.owner.since).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "Africa/Lagos" })}`}
                </p>
              </div>
            </div>
            <div className="mt-4">
              {b.owner.otherBusinesses !== undefined && <Row label="Other businesses">{b.owner.otherBusinesses ? b.owner.otherBusinesses : "None"}</Row>}
              {b.owner.moderation && (
                <Row label="Moderation history">
                  <Badge tone={b.owner.moderation === "clean" ? "success" : "warning"}>{b.owner.moderation === "clean" ? "Clean" : "Warned"}</Badge>
                </Row>
              )}
              {b.owner.membershipActive !== undefined && (
                <Row label="Membership">
                  <Badge tone={b.owner.membershipActive ? "success" : "neutral"}>{b.owner.membershipActive ? "Active" : "Not active"}</Badge>
                </Row>
              )}
            </div>
            {b.owner.memberId && (
              <Link href={`/members/${b.owner.memberId}`} className="mt-3 inline-block text-sm font-medium text-brand-500 hover:underline">
                View member profile
              </Link>
            )}
          </Section>
        </div>
      </div>
      {actions.dialogs}
    </div>
  );
}
