@AGENTS.md

# DANG Admin (dang-fe)

Admin panel for the DANG community app. Next.js 16 (App Router, Turbopack), React 19, Tailwind v4, TanStack Query, Zustand, react-hook-form + zod, recharts, Tiptap. Read `AGENTS.md` first: this Next.js has breaking changes (e.g. `params`/`searchParams` are Promises; await them in server pages).

## Commands

- `npm run dev` — dev server on :3000 (usually already running in the user's terminal; attach to it rather than starting another).
- `npx tsc --noEmit -p .` — type-check. Pre-existing errors live in `features/community/components/detail/members-tab.tsx`, `features/community/components/list/create-space-button.tsx`, `features/learning-hub/hooks/use-url-filters.ts`, `features/learning-hub/schemas/lesson.schema.ts`, `components/charts/area-trend-chart.tsx`, `components/ui/multi-area-chart.tsx`. Don't treat those as regressions.
- `npx eslint <paths>` — lint (React Compiler rules are on: no sync `setState` in effects, no impure calls like `Date.now()` during render, prefer `useWatch` over `watch`).

## Architecture

- **Feature folders**: `features/<feature>/{api,components,data,hooks,schemas,types.ts}`. Routes in `app/` are thin: they set `metadata`, await params, and render one client screen from the feature.
  - `api/*.service.ts` — every method checks `isMockMode` (`lib/api-client.ts`: true when `NEXT_PUBLIC_API_URL` is unset). Real mode calls `apiRequest`; mock mode mutates in-memory stores in `data/mock.ts` after a short `delay()`. **Mock data resets on a full page reload** — test mutations with client-side navigation.
  - `hooks/use-*.ts` — TanStack Query keys per feature (`xKeys.all` prefix); mutations invalidate the whole feature prefix.
- **Route groups**: `(dashboard)` wraps pages in `AppShell` (sidebar + topbar); `(auth)` and `(live)` are full-screen, outside the shell.
- **Hub pattern**: section header + `TabNav` live in a `(hub)/layout.tsx` (learning-hub, commerce/lifestyle, members) or a shell component (`EventsShell`, `MembersShell`, `MemberShell`). Each tab is its own URL.
- **Server → client boundary**: server pages must not pass functions to client components. For render-prop wrappers, add a small client switch (see `features/members/components/member-tab.tsx`).
- **Page-level UI state** shared between header and tabs (date range, open drawer/dialog) uses a tiny Zustand store next to the shell (`useEventsUi`, `useMembersUi`, `useMemberDialog`).
- **Forms**: `FormField` render-prop gives `{id, invalid, aria-describedby}`. Spread it onto our `Input`/`Select`/`Textarea`; for **native** `<input>` strip `invalid` first (a local `native()` helper does this) or React warns about a non-boolean attribute.
- **Dates**: display in `Africa/Lagos`; convert form date+time with `zonedTimeToIso` (`lib/timezone.ts`).

## Layout & design decisions

- Root font-size is 15px, so Tailwind spacing is ~6% smaller than Figma px. Where the design gives exact px, use arbitrary values. The sidebar is `w-[240px]` and main padding `lg:px-[24px]` so the content area is exactly **1152px at 1440 wide** (designs measure against this).
- `--font-heading` = Satoshi (loaded from fontshare in `app/layout.tsx`).
- Logo (`components/layout/logo.tsx`) is a 60×20 PNG rendered `unoptimized` at larger sizes; `tone="white"` inverts it. A hi-res/SVG export is still needed for crisp rendering.
- Shared UI additions made for this project:
  - `Dialog` accepts `className` (custom size / dark theme). `placement="right"` = drawer.
  - `DropdownMenu`: `theme="dark"`, `width`, item `divider`, and auto-flips upward near the bottom of the viewport.
  - `DataTable`: `minWidth` (default 720).
  - `FileDropzone`: `boxClassName` to resize the drop area.
  - `StatCard` tone `warning`.
- Screenshots in the browser pane often lag one frame; confirm state via the DOM before "fixing" a visual mismatch.

## Modules built (Oct 2026)

- **Auth** `app/(auth)`: login → 2-step (`/two-step`), forgot → `/verify-email` → `/reset-password` → `/reset-success`. Mock: any 4-digit code works except `0000`; password < 6 chars fails. Flow state (email/token) is in-memory (`features/auth/stores`), never in the URL. Panel images: `public/images/signin-image-*.{png,jpg}`, `forgot-pwd.png`.
- **Dashboard** `/dashboard`: KPIs, needs-attention, calendar, growth chart, activities/spaces (564×529 cards), members table.
- **Notifications** `/notifications` (+ `/settings`).
- **Commerce → DANG Lifestyle** `/commerce/lifestyle` (+ `/testers`, `/feedback`, `/drops/new`, `/drops/[id]/edit`). Product images: `glow-serum.jpg`, `bodu-butter-product.jpg` (typo in filename is the user's), `oud-parfum-product.jpg`; hair oil has no image yet.
- **Community live room**: `CreateLiveRoomButton` opens the drawer from the space header; speakers modal is 646×566.
- **Events** `/events` (+ `/all`, `/live`, `/calendar`), Create Event 3-step drawer, RSVP drawer, calendar quick-add.
- **Event studio** `/event-studio/[eventId]` (`features/events/studio`): pre-join, settings, going live, gallery/speaker/share layouts, host menu, leave menu, end session, stream-ended + restart. Uses real `getUserMedia`/`getDisplayMedia` locally; **no streaming SDK yet** (designs resemble 100ms prebuilt). Participants, chat, mute-all etc. are mock (`studio-data.ts`). Virtual backgrounds/blur are stored but not rendered (needs the SDK's segmentation). The in-app browser blocks camera/screen capture — test in Chrome.
- **Members** `/members` (+ `/all?attention=…`), profile `/members/[id]` with tabs membership/activity/community/payment/account/security; Send Message and Change Membership drawers, suspend/warn/recovery-code dialogs, add/import (CSV `name,email,plan`).

- **Rewards & Gamification** (sidebar "Leaderboard") `/leaderboard` (+ `/points`, `/challenges`, `/badges`, `/board`) and member tab `/members/[id]/rewards`. `features/rewards`; standings are derived from the members mock store. Inline table point editors (`PointsInput`) commit on blur/Enter. Challenge thumbnail default: `public/images/good-bye.png`.
  - **Share Top 3 Leaders** (`share-top-members.tsx`, "Share" on the Top Members card on Overview + Leaderboard): podium preview, Tiptap caption, platform chips, copy link, success step (one `<dialog>` with swapped content — two dialogs fire close events out of order). Facebook/X/Telegram/WhatsApp open their web share intents with the public link `/share/leaders/YYYY-MM` (outside the shell, renders `ShareCard`, the music-share format). Instagram has no web intent: the card is rendered off-screen and exported with `html-to-image` (fonts embedded manually; the lib can't read the cross-origin Satoshi CSS), then the system share sheet or download + caption copied. Link unfurls need the backend to serve an og:image of the card; mock shows current standings for any period.
  - **Podium** (`features/rewards/components/podium.tsx`) must match the design reference exactly. It is drawn on the design's 1440×770 artboard: blocks/rays/crown/doodles are one SVG (`viewBox="0 0 1440 770"`), avatars/chips/names/pills are HTML positioned with `at(x, y)` (percent of the artboard) and sized in container units (`cw(px)`, container-type inline-size). To tweak, edit coordinates in `PLACES` / the SVG paths — don't switch to flex layout. Container uses `aspect-[1440/770]`; callers only control width.

- **Payments & Revenue** `/payments` (+ `/plans`, `/subscribers`, `/transactions`), outside the tabs: `/payments/plans/new`, `/payments/plans/[id]` (+ `/edit`), `/payments/subscribers/[subscriptionId]`. `features/payments`. Mock is seeded (`mulberry32`) so numbers are stable across reloads; Overview KPIs/chart are computed from the transactions store for the chosen range vs the previous equal window. Subscribers/Transactions/Plans filters live in the URL (`useUrlState` + zod schemas); "Back to Subscribers" returns to the last filtered list. Export report = CSV of transactions (current Transactions filters, else last 30 days). Receipts are plain text until the backend can render PDFs. Plan prices follow the payments designs (Baby ₦5,000, Leader ₦8,000/mo, Leader Annual & Boss ₦86,400/yr) — they differ from the Members module placeholders.
  - The hub layout calls `await connection()` so `useSearchParams` needs no `<Suspense>`. Wrapping the screens in `<Suspense>` instead delayed hydration of the whole tab by ~20s in dev.

- **Inner Circle** (Community sub-nav) `/community/inner-circle` (+ `/conversations`, `/meetings`, `/members`). `features/inner-circle`. Members are the Members-store records on the Leader/Boss plans (profile links are real); "Remove from Inner Circle" only hides them here. Chat: send text/emoji/files/images (data URLs in mock), toggle reactions, day dividers, search. Create Meeting is a 3-step drawer (details → date/time WAT → review) opened from the Meetings tab, the Schedules "+" and the composer's video icon; published meetings also appear in Schedules. The header range/Export (members CSV, chat TXT) live in `useInnerCircleUi`. The composer has no text-format or GIF buttons yet (design shows them).
- **Moderation & Safety** (Community sub-nav) `/community/moderation` (Reports) + `/crisis`, `/log` under a `(tabs)` group; case pages outside it: `/community/moderation/reports/[caseId]`, `/community/moderation/crisis/[signalId]`. `features/moderation`. Separate from the per-space approval queue at `/community/spaces/[id]/moderation`. Reports "All" = raised in the last 7 days; Resolved = every resolved case. Every action (warn/suspend/ban/remove/dismiss) resolves the case and writes a log line; suspend/ban also set the Members-store status. Undo on a suspension writes a "Lifted" line (the log is append-only by design) and reopens the case. Action dialogs live in `useReportActions` / `useCrisisActions` so the table row menus and case pages share them. Unmask requires a written reason, is red in the log, and never shows the identity in the panel. Crisis "Looked at by" = last moderator who acted. Support resources are a placeholder list (real list belongs in Settings).
  - Shared UI added: `TabNav` item `count`, toast `icon` override, `OptionPicker` `searchPlaceholder`.
- **Directory** (Business nav) `/directory` (Businesses) + `/verification`, `/services` under a `(tabs)` group; detail `/directory/[businessId]` (`?from=verification` sets the back link). `features/directory`. Mock is seeded (`mulberry32`) to the design counts: 128 listed (94 verified / 25 unverified / 9 archived); the verification queue is 9 pending / 3 needs changes / 4 rejected. Rejected submissions never appear under Businesses. Restore brings a profile back unverified. Business actions (verify, ask for changes, reject, remove tick, archive, restore, delete with typed DELETE, message the owner) live in `useBusinessActions`; service actions (add, rename, move, merge into another, merge N selected, retire, delete, make official, reject) in `useServiceActions`. "Add a service" sits in the shell header, shown only on the Services tab. Service usage counts are stored numbers (merge sums them); the eye drawer matches businesses by the service's first word, so it is approximate until the backend links services to profiles.
  - Shared UI added: `OptionPicker` option `heading` (group label, e.g. Nigeria / Diaspora).
- **Settings** `/settings` (General) + `/admins`, `/safety`, `/data`, `/audit`. `features/settings`. Sidebar "Admin Users" (`/admin-users`) redirects to `/settings/admins`. The layout calls `await connection()` (the audit tab reads `?who=` from "See what they did"). General text fields save on blur/Enter (Esc reverts); pickers and toggles save immediately; every change writes a Settings audit entry (`recordAudit` in `data/mock.ts`). Directory service calls `recordAudit` too. Safety: crisis lines feed Moderation's "Send the support resources" dialog; renaming a report reason mutates Moderation's `REASON_LABEL`; reorder is drag (dnd-kit `SortableList`) with an optimistic cache update. Data: Export now records the export and, in mock mode, downloads the members sample (the real one is emailed); erasure needs typed ERASE. Admin people share ids with the moderation `MODERATORS` list; "you" is `CURRENT_ADMIN` (`me`). No Branding tab yet (not designed).
  - Shared UI: `DecisionDialog`/`FieldLabel` moved to `components/ui/decision-dialog.tsx` (Directory re-exports them).
- **Content** (sidebar "Content", founder posts for Dang Hub) `/content`, `/content/new`, `/content/[id]/edit`. `features/content`. 57 seeded items (48 published / 6 scheduled / 3 drafts). Row menus differ by status; publish/schedule/unpublish/pin/duplicate/delete go through `useContentActions` (`components/shared.tsx`), which uses `mutateAsync` so toasts/Undo still work after the editor unmounts. Editor: Video (YouTube/Vimeo link check), Audio (object-URL upload, duration from metadata, pseudo-waveform — real peaks need server decoding), Read (duration = words/200). Publishing a draft validates with `publishProblems`; drafts save with anything. "Each member’s local time" is stored as WAT; per-member fan-out is a backend job.
  - Shared UI added: `OptionPicker` (listbox with descriptions/counts/check), toast `action` (e.g. Undo) and `warning` tone.

## Open items

- Real backend wiring (all services are mock-first); auth session/route protection not implemented.
- Streaming SDK integration for the event studio.
- Plan prices are placeholders: DANG Baby ₦10,000/mo, DANG Boss ₦20,000/mo (design showed ₦10,000 for both), DANG Leader ₦96,000/yr.
- "Stream ended" screen still uses a 👋 emoji (user chose not to swap in an image).

## Git

- Commits so far: `e45a3fd` first commit, `051dfee` learning hub, `5f99bf8` events, DANG lifestyle, notifications, live sessions (committed by the user).
- "Add Members and Rewards & Gamification modules" (branch `feat/members-rewards`, not pushed): Members module, Rewards & Gamification module, DataTable `minWidth`, studio Maria/Shola photos, `good-bye.png`, this file.
- Only commit when asked.
