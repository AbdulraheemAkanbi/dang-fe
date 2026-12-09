# DANG Admin — How the System Works

A walkthrough of the DANG admin web app **as designed**: who uses it, what each staff role can do, and how every module behaves. It is written for the backend team, so each module ends with **what the backend needs to provide**.

- **Source of truth:** the Figma designs, as built in the admin web app (`dang-fe/dang`). Every screen described here exists in the app today on mock data.
- **Where the current API differs** from the designs, see [Appendix A](#appendix-a--where-the-current-api-differs-from-the-designs).

---

## Contents

1. [The big picture](#1-the-big-picture)
2. [Staff roles](#2-staff-roles)
3. [Permissions by module](#3-permissions-by-module)
4. [Things every module relies on](#4-things-every-module-relies-on)
5. [Modules, one by one](#5-modules-one-by-one)
6. [How the modules connect](#6-how-the-modules-connect)
7. [Appendix A — where the current API differs from the designs](#appendix-a--where-the-current-api-differs-from-the-designs)

---

## 1. The big picture

DANG is a community for women: a mobile app for **members** and this web app for the **staff** who run it.

**Members** (mobile app only, never the admin app):

| Plan | Notes |
|---|---|
| Free | Basic access |
| DANG Baby | Paid, entry tier |
| DANG Boss | Paid |
| DANG Leader | Paid, top tier |
| **Inner Circle** | A private group of top-tier members (Boss and Leader) with its own chat, meetings and rules |

Members join **spaces** (topic communities), post (including **anonymously**), reply to the founder's content, attend events, take courses, list businesses in the directory, earn points and badges, and contact support.

**Staff** use the admin app to run all of this. Ifedayo (the founder) is the **Owner**.

**Writing style the designs follow:** plain sentences, members referred to as "she", and every risky action confirmed in a dialog that says exactly what will happen. The backend's error messages are shown to admins as-is, so they should read the same way.

---

## 2. Staff roles

### 2.1 The four roles (from Settings › Admins › "What each role can do")

| Role | What it reaches (design wording) |
|---|---|
| **Owner** | Everything, including billing and deleting the community. There is exactly one Owner, Ifedayo, and she **cannot be changed** from the admin app. |
| **Admin** | Everything except billing and removing the owner. Admins can invite and remove other admins, but not the owner. |
| **Moderator** | Reports, crisis signals and the action log. **No member data, no settings, no billing.** |
| **Editor** | Content, events, courses and the directory. **No member data, no settings, no billing.** |

```mermaid
flowchart TD
    O["Owner — Ifedayo<br/>everything + billing"] --> A["Admin<br/>everything except billing"]
    A --> M["Moderator<br/>safety"]
    A --> E["Editor<br/>content"]
```

Moderator and Editor are peers covering different areas, not a ladder.

**"No member data"** means a Moderator or Editor cannot browse the Members module, see payment details or export data. A Moderator still sees what a **case** needs: the reported member's name, her strikes and the reported content. That is part of the case, not access to her record.

### 2.2 Managing the team (Settings › Admins)

- **Active list:** name, role, last active, who added them, joined date.
  - Filter by role, with counts per role.
  - Search.
  - Two tabs: Active and Invited.
- **Invite:** name, email and a role (Admin, Moderator or Editor). The invite note for each role spells out its reach.
  - Pending invites can be **resent** (fresh link), **changed** (a new role on the same link: "they get the new role when they accept") or **cancelled**.
  - Expired invites are flagged.
- **Change a role:** "This takes effect the moment you save it. If she is in the middle of something she will be bounced out of it." The backend must **revoke or downgrade that admin's live session immediately**.
- **Remove an admin:** they lose access at once.
- **The Owner row** has no actions.
- **"See what they did"** on each admin opens their audit page (section 5.17).
- **Every change** here is written to the audit log.

### 2.3 Who can do what in team management

| Action | Owner | Admin | Moderator | Editor |
|---|---|---|---|---|
| See the admin list | ✅ | ✅ | ❌ | ❌ |
| Invite an Admin | ✅ | ✅ | ❌ | ❌ |
| Invite a Moderator or Editor | ✅ | ✅ | ❌ | ❌ |
| Change a role or remove an admin | ✅ | ✅ (never the Owner) | ❌ | ❌ |
| Change their **own** role | ❌ | ❌ | ❌ | ❌ |
| Change or remove the Owner | ❌ | ❌ | ❌ | ❌ |

### 2.4 Sensitive actions (designed rules)

| Action | Rule |
|---|---|
| **Unmask an anonymous member** | Only for immediate risk to life. Needs one of the four agreed reasons, a written "what made you decide" and the word UNMASK typed in. Recorded permanently under the admin's name. **Ifedayo is emailed within the minute.** The member is never told. The identity is never shown in the panel: unmasking opens the record in the action log. |
| **Assign a report to another admin** | Super admins (Owner) only. Everyone else can only take a case themselves. |
| **Erase a member's data** | Admin and above. Type ERASE. Cannot be undone. |
| **Delete a directory business** | Admin and above. Type DELETE. |
| **Billing** | Owner only. |

---

## 3. Permissions by module

✅ full · ✏️ part (see the module's section) · ❌ no access

| Module | Route | Owner | Admin | Moderator | Editor |
|---|---|---|---|---|---|
| Dashboard | `/dashboard` | ✅ | ✅ | ✏️ safety widgets | ✏️ content and event widgets |
| Members | `/members` | ✅ | ✅ | ❌ | ❌ |
| Content (Dang Hub) | `/content` | ✅ | ✅ | ✏️ remove replies, warn | ✅ |
| Community › Spaces | `/community/spaces` | ✅ | ✅ | ✏️ space approval queues | ❌ |
| Community › Moderation & Safety | `/community/moderation` | ✅ | ✅ | ✅ (no unmask approval, no assigning others) | ❌ |
| Community › Inner Circle | `/community/inner-circle` | ✅ | ✅ | ✏️ chat moderation, strikes | ❌ |
| Learning Hub | `/learning-hub` | ✅ | ✅ | ❌ | ✅ |
| Events (and the event studio) | `/events` | ✅ | ✅ | ❌ | ✅ |
| Commerce › DANG Lifestyle | `/commerce/lifestyle` | ✅ | ✅ | ❌ | ✏️ drops; not tester details |
| Directory | `/directory` | ✅ | ✅ | ❌ | ✅ (delete is Admin+) |
| Payments & Revenue | `/payments` | ✅ | ✏️ everything but billing | ❌ | ❌ |
| Communications | `/communications` | ✅ | ✅ | ✏️ support tickets | ✏️ Help Centre, drafts |
| Notifications (own) | `/notifications` | ✅ | ✅ | ✅ | ✅ |
| Leaderboard (Rewards) | `/leaderboard` | ✅ | ✅ | ❌ | ✏️ challenges and badges copy |
| Messages (own DMs) | `/messages` | ✅ | ✅ | ✅ | ✅ |
| Settings | `/settings` | ✅ | ✅ | ❌ | ❌ |

The app will hide what a role can't reach, but **the backend must enforce every row**. The app is not a security boundary.

---

## 4. Things every module relies on

### 4.1 Signing in (design flow)

```mermaid
flowchart LR
    L["Sign In<br/>email + password<br/>Remember Me"] --> T["2 Step Verification<br/>code emailed to the admin<br/>Resend after 00:45"]
    T --> D["Dashboard<br/>(or the page they were going to)"]
    L -. "Forgot password?" .-> F["Forgot Password<br/>email"]
    F --> V["Check the email"]
    V --> R["Reset Password<br/>new + confirm"]
    R --> S["Success → Back to Login"]
```

- **Two-step is on for every admin.** After the password, a code is emailed and must be entered. "Resend Code" unlocks after a 45-second countdown.
- **Remember Me** keeps the admin signed in after the browser closes; otherwise the session ends with the tab.
- **When a session expires**, the admin goes back to Sign In and returns to the page they were on.
- **Log out** (avatar menu): "Log out" ends this device, "Log out everywhere" ends every device, and "Stay signed in" cancels.
- **My account** (avatar menu): name, email, read-only role ("only the owner changes roles"), time zone, change password, two-factor badge, and "Sign out everywhere else" with a device list.

**Backend needs:**
- Staff-only login.
- The emailed second step, with resend throttling.
- Refresh tokens.
- Logout for this device or all devices.
- A "who am I" endpoint returning name, email, role, avatar and two-factor status.
- A device/session list.
- Change password.
- Password reset by email.

### 4.2 The audit log (Settings › Audit log)

**Every admin action in Settings, and in other places marked below, is recorded.** Each entry has:
- who did it;
- the area (General, Safety, Admin users, Data, Directory);
- what changed, from what to what;
- when;
- whether it is **sensitive** (for example an unmask, erasure or role change).

- **Filters:** area, admin, date range, with counts per area and per admin.
- **Who** names and "See all" link to **one admin's page**: total actions, last 30 days, sensitive actions, unmasks, and their full list.
- **Export** to CSV. The export itself is audited.

### 4.3 The moderation action log (Moderation › Action log)

A separate, **append-only** log of moderation decisions:
- warn, suspend, lift, ban, remove, dismiss;
- unmask;
- crisis check-in, resources sent, checked in, escalate;
- approve, reject (anonymous posts).

Each line has the subject, reason, outcome, moderator, time, a reference to the case or signal, and the moderator's note. **Undoing a suspension adds a "Lifted" line; nothing is ever edited or deleted.** Unmasks show in red.

### 4.4 Notifications, inbox and urgent (topbar)

- **The bell** opens Notifications: the admin's own activity feed, with categories, read/unread and their own notification settings.
- **The avatar** opens the profile dialog:
  - **Inbox:** items for this admin, with chips that count unread. Clicking an item marks it read and goes to the related page.
  - **Urgent:** **only** crisis signals and broken promises (for example an anonymous post past its 6-hour promise, or an overdue support ticket). A red dot on the avatar shows the urgent count.
- **The chat icon** opens Messages, with an unread badge.

### 4.5 Starting-soon reminders

Thirty minutes before an event or live room the admin is involved in, a card pops up (Join / Snooze 5, 10 or 15 minutes / Dismiss) and stays until 10 minutes after the start. **Backend needs:** "what starts in the next two hours that this admin hosts or is part of".

### 4.6 Time and dates

Everything is shown in **Africa/Lagos (WAT)**. Scheduling forms let the admin pick a zone, or "each member's local time". The backend must store the zone chosen, not just a UTC time, so an edit shows the same wall-clock time.

---

## 5. Modules, one by one

### 5.1 Dashboard

**What admins see:**
- KPIs: members, revenue, engagement.
- **Needs attention:** failed payments, incomplete profiles, flagged members, cancellations. Each links to a filtered Members list.
- A calendar of events.
- A growth chart.
- Recent activities and top spaces.
- A starting-soon card.
- A members table.

**By role:** Owner and Admin see everything. Moderators see the safety parts (open reports, crisis signals). Editors see content and event activity. Neither Moderators nor Editors see revenue or the members table.

**Backend needs:** one summary endpoint per widget, with a date range and "vs previous period" figures.

### 5.2 Members (Owner, Admin)

**List** (`/members`):
- Overview, then a full list with search, filters (plan, status) and sort (newest, oldest, engagement, name).
- **Needs attention** filters: failed payments, incomplete profiles, flagged, cancelled.

**Profile** (`/members/[id]`), with tabs:
- **Membership:** plan, history, change plan.
- **Activity:** posts, comments, events, spaces, lessons, RSVPs.
- **Community:** spaces, followers.
- **Payment:** her transactions.
- **Account:** details.
- **Security:** sessions, **recovery codes**.
- **Rewards:** points, badges.

**Actions:**
- **Send message:** opens a DM in Messages.
- **Change membership:** pick a plan, now or at renewal.
- **Warn** and **Suspend:** with a reason and duration; both go in the action log.
- **Generate a recovery code.**
- **Add** a member, or **import** a CSV (`name,email,plan`).

**Member statuses:** active, inactive, suspended.

**Backend needs:**
- Paginated search with filters and counts.
- The member profile with each tab's data.
- Plan change (now or next renewal).
- Warn and suspend, writing to the action log.
- Recovery codes.
- Create, and bulk import with per-row errors.

### 5.3 Content — Dang Hub (Owner, Admin, Editor; Moderators on replies)

Founder posts that members see in the app.

**Library** (`/content`):
- **KPIs:** published, scheduled, views this month, replies this month (each vs last month).
- **Status chips:** All, Published, Scheduled, Drafts.
- **Tier tabs:** Everyone, DANG Boss, DANG Leader, Inner Circle. Picking a tier other than Everyone shows that tier's engagement: pieces, members who can see them, average completion, pieces opened per member, upgrades credited.
- **Filters:** Type (Video, Audio, Read), Group (Business, Wellness, Faith, Health, Motherhood, Money), Series.
- **Table:** content, type, group, date, views, replies, status.
- **Row menu** (by status): edit, open with replies, see performance, duplicate, pin to Dang Hub (only one piece pinned at a time), unpublish (back to drafts; views and replies kept), publish now, reschedule, move to drafts, delete.

**Editor** (`/content/new`, `/content/[id]/edit`):
- **Type:**
  - Video: a YouTube or Vimeo link.
  - Audio: an upload, with duration from the file.
  - Read: an article, with duration = words ÷ 200.
- **Fields:** title, description or article, cover, **who can open it** (Everyone, DANG Boss, DANG Leader, Inner Circle), group and series.
- **Options:** push notification, "new" badge, pin.
- **Publishing:** Publish now, or schedule with a zone ("each member's local time" means 6:00 AM wherever each member is).
- Drafts save with anything. Publishing checks that the piece is complete.

**Piece page** (`/content/[id]`):
- Views, likes, replies and completion, each vs last month.
- The piece itself, with "View as a member" preview.
- **Replies:**
  - Sort by newest, oldest or most liked. Pinned replies stay on top.
  - Tier tags on authors (Boss, Leader, Inner Circle).
  - Answers to a reply are folded under "N replies".
  - "Reply as DANG" posts as Ifedayo.
- **Reply menu:** reply as DANG, pin, open the member, then **Moderation**: open the report, warn the member, remove.
  - **Remove** asks a reason and has "Warn her as well" (on by default when the reply was reported). The text explains: "This would be her second warning. A third suspends her."
  - Removes and warnings go in the **action log**.
  - **Three warnings suspend her** automatically.
  - Undo restores the reply, but not the warning.
- **Who is replying:** reply counts per tier.
- **Needs a look:** reported replies. "Open" shows the report with **Keep it up** (clears the report) or **Remove it**.

**Statuses:** draft, scheduled, published (scheduled pieces go live by themselves at their time).

**Backend needs:**
- Content CRUD with access tier, group, series, schedule and zone.
- Scheduled publishing as a job, plus per-member local-time fan-out.
- Media upload (audio, cover).
- Metrics per piece and per tier.
- Replies with pin, nesting, tiers and reports.
- Remove-with-warn, a warning counter per member with auto-suspend at three, and action-log entries.

### 5.4 Community › Spaces (Owner, Admin; Moderators on approval queues)

- **Spaces list:** create (name, category, cover, privacy, rules), edit, archive, restore (both confirmed).
- **A space:**
  - Feed: posts with up to 4 photos, attachments, @mentions and #hashtags.
  - Members.
  - Its own **approval queue** (`/community/spaces/[id]/moderation`).
  - About & Settings.
  - Live rooms, with speakers.
- **Space roles** (member, moderator) are for members who help run a space from the app. They are not staff.

**Backend needs:**
- Space CRUD, archive and restore.
- Posts with media, mentions and hashtags.
- Members, with space roles.
- A pending-post queue per space (approve or reject with a reason).
- Live rooms, with schedules and speakers.

### 5.5 Community › Moderation & Safety (Owner, Admin, Moderator)

Four tabs: **Reports**, **Crisis**, **Anonymous** and **Action log**, plus a case page and a signal page.

#### Reports (`/community/moderation`)
- **KPIs:** open reports, "Urgent today", and others.
- **Scopes:** All (raised in the last 7 days), Unassigned, Mine, Resolved (every resolved case).
- **Filters:**
  - Kind: post, reply, message, profile.
  - **Reason:** threats, harassment, spam, impersonation, privacy, misinformation, off topic, other. **Threats** has its own toggle button.
  - Priority: high, normal, low.
- **Table:**
  - **Reported member**, with a hover card: plan, joined, strikes, reports, posts, spaces, and "Open her profile".
  - Reason (threats in red), priority, status, assignee.
- **Assigning:**
  - **Owner:** "Assign to an admin…" from the row menu or the bulk bar. A picker shows each moderator with their open-case load.
  - **Everyone else:** "Assign to me" only.
- **Case page** (`/community/moderation/reports/[caseId]`):
  - The reported content and the reporter.
  - The member's prior record: earlier warnings and suspensions.
  - A timeline and the assignee.
  - **Actions:** warn, suspend, ban, remove the content, dismiss. Each needs a reason from an agreed list ("Why"), resolves the case and writes an action-log line.
  - **Suspend and ban** also change the member's account status.
  - **Undo a suspension:** writes "Lifted" and reopens the case.

**Case statuses:** open, in review, resolved. **Outcomes:** warned, suspended, banned, removed, dismissed.

#### Crisis (`/community/moderation/crisis`)
Signals raised automatically when a post or message matches the crisis detector (phrases are managed in Settings › Safety).

- **Statuses:**
  - **Urgent** (needs a human); the filter calls it "Urgent only", and the KPI is "Urgent today".
  - Checked in.
  - Closed.
- **Signal page** actions:
  - **Check in:** a private message to her, optionally with the support lines.
  - **Send the support resources:** the lines from Settings › Safety.
  - **Mark checked in.**
  - **Escalate:** goes to Ifedayo immediately, with "why" and a message.
  - **Unmask:** if the author is anonymous; the strict rules in section 2.4 apply.
- **"Looked at by"** is the last admin who acted.

#### Anonymous (`/community/moderation/anonymous`)
Members can post anonymously. Every anonymous post waits for a human **before it goes live**. **The promise to members: live within 6 hours.**

- **Queue:**
  - KPIs: waiting now, oldest waiting, approved and rejected this week.
  - Scopes: Waiting, Approved, Rejected, Flagged by the system.
  - Flags: **"Check this one"** (safety language) and **"Looks like spam"**.
  - Filters: space, time waiting, flagged.
  - Bulk approve or reject.
  - When nothing is left: "Nothing waiting".
- **Review page:**
  - The post exactly as it will appear, and why the system marked it.
  - **Approve and publish** (she is told it went live).
  - **Reject**, with a reason she is told: selling, names someone, unkind, belongs on her own profile, off topic, other. She can also be sent a note. A rejection is not a strike.
  - **Send her the crisis resources:** without deciding, and without revealing her.
  - **Unmask:** rules as in 2.4.
- **Order:** "check this one" first, then oldest.
- After a decision the page moves to the next waiting post ("1 of N waiting").
- **The admin never sees who wrote an anonymous post.**

#### Action log (`/community/moderation/log`)
- Filter by action group (warnings, suspensions, bans, removed, dismissed, unmasks), moderator and date range.
- Each line opens its detail.
- Export.

**Backend needs:**
- Reports, with assignment rules (section 2.4).
- Member prior record (strikes).
- Actions that resolve the case, change account status and write the log.
- The crisis detector and signals, with escalation email to the Owner.
- The anonymous queue, with flags, decisions and reasons, a 6-hour SLA, and an urgent alert when broken.
- Unmask with a mandatory reason, an Owner email and a permanent log entry.
- The append-only action log with filters and export.

### 5.6 Community › Inner Circle (Owner, Admin; Moderators on chat and strikes)

Tabs: **Overview**, **Conversations**, **Meetings & Sessions**, **Members**, **Rules**.

**Overview:** member, session, message and media counts, recent messages, upcoming sessions.

**Conversations:**
- **Chat:** messages, images, files, links, reactions, day dividers, search.
  - The header shows "N People • N Active now", plus a ⚙ for Circle settings.
- **Hover toolbar on each message:** message her **privately** (opens a DM), **pin**, **star** (private to the admin), and ⋯.
  - ⋯ menu: pin message, copy text, message privately, **mute her for 24h**, **delete for everyone** (with Undo), **remove from circle**.
- **Pinned messages** sit in a bar above the chat.
- **Schedules:** upcoming sessions, with a reminder toggle.
- **Circle settings:**
  - Photo, name, tagline.
  - Privacy: **Private — approval required**, or **Invite only** (hidden from search, join by link).
  - Member permissions: send photos, docs & links; start audio rooms; invite others; see the member list.
  - Guidelines.
  - Saved together with "Save changes".

**Meetings & Sessions:**
- **Live** cards show "N listening" and Join Live. **Upcoming** cards show the date, "N interested" and Remind Me.
- **About this meeting:** description, host, date and time, attendees.
  - Edit Meeting.
  - Share Link.
  - **End Session** (live) or **Cancel Session** (upcoming).
- **Create meeting:** 3 steps (details → date and time in WAT → review), with notify and record options and publish or draft. Published meetings also appear in Schedules.

**Members:**
- **Table:** member, ID, joined, engagement, last active, status.
- **Filters:** All, Active, Inactive, Suspended. Search and sort.
- **Menu:**
  - View profile.
  - **Send message.**
  - **Make circle admin.**
  - See strikes.
  - Mute for 24 hours, or unmute.
  - **Suspend member:** inside the circle only.
  - **Remove from circle:** with Undo; she then needs approval to rejoin.
- **Circle admin** is a member-level role inside the circle, not staff.

**Rules** ("Circle rules — N active"; changes apply instantly on web and mobile):
- **Community guidelines:**
  - On or off.
  - "Members must accept before joining" (tick "I agree").
  - A numbered list: drag to reorder, edit, delete (confirmed), add.
- **Posting rules:**
  - Who can post: all members, admins & hosts, or admins.
  - **Slow mode:** off, or one message per 10s, 30s, 1 min or 5 min.
  - Allow links. When off, links are blocked and the member sees why.
  - Allow photos, videos & docs.
  - Allow voice notes.
  - Who can start audio rooms.
  - **New member quiet period:** can read but not post for the first 24 hours, 3 days or a week.
- **Content filters:**
  - **Blocked words & phrases.**
  - **When a message matches:** hide & notify admins, hide quietly, or post it and flag it for admins.
  - **Auto-flag repeated messages:** the same message 3+ times in 5 minutes.
- **When rules are broken (the strike ladder):**
  1. **Warning:** she sees the rule she broke.
  2. **Mute 24 hours:** she can read but can't post.
  3. **Remove from circle:** needs admin approval to rejoin.
  - **Strikes reset after** 7, 30 or 90 days.
  - **Email the member:** on or off.
- **Circle Defaulters** (last 7 days): blocked, warned and muted counts, and the latest cases. Each opens the member's **strikes**: "2 of 3 strikes · resets 28 Nov", a progress bar, "Muted until…", her history (rule broken, what she wrote, the consequence) and a note to her. Buttons: **Clear strikes**, **Unmute now**, **Remove from circle**.

**Backend needs:**
- Circle chat:
  - messages, attachments, reactions;
  - pin and star;
  - delete for everyone;
  - search;
  - realtime delivery.
- Circle membership and its states: circle admin, muted until, suspended in circle, removed.
- Circle settings.
- **Rule enforcement on the server:**
  - who can post;
  - slow mode;
  - link, media and voice permissions;
  - the quiet period;
  - blocked phrases and the match action;
  - repeat detection.
- The strike ladder, with automatic consequences and reset window.
- The defaulters feed.
- Meetings: CRUD, live status, end and cancel, interested and reminders.

### 5.7 Learning Hub (Owner, Admin, Editor)

- **Courses:** published or draft, and pricing (free, or paid).
- **Course builder:** modules, then lessons of three kinds: video + text, video only, text only. Each lesson can have resources and an estimated duration. Removing a lesson is confirmed. No assessments in this version.
- **Learners:** completed, in progress, not started.
- **Live sessions:** live or upcoming.
- **Learning spaces:** members, with member or moderator roles.

**Backend needs:** courses, modules and lessons with video uploads; pricing; learner progress; sessions; learning spaces.

### 5.8 Events and the Event Studio (Owner, Admin, Editor)

- **Events:**
  - Format: virtual, in person, hybrid.
  - Kind: workshop, meetup, panel, masterclass, social, community.
  - **Registration:** open, approval, or invite only.
  - **Visibility:** public, members, Inner Circle.
  - Status: draft, published, live, ended.
- **Create Event:** a 3-step drawer.
- **RSVPs:** a drawer with approve or decline when registration needs approval.
- **Calendar:** quick-add.
- **Event studio** (`/event-studio/[eventId]`):
  - Pre-join (camera, mic, settings), then go live.
  - Layouts: gallery, speaker, screen share.
  - Host menu, participants, chat, mute all.
  - End session, "stream ended", restart.
  - **A streaming provider still has to be chosen.** The designs resemble 100ms.

**By role:** Editors see RSVP counts but not attendee personal details.

**Backend needs:**
- Event CRUD with the states above.
- RSVPs with approval.
- A calendar feed.
- Streaming integration: room tokens, recording.

### 5.9 Commerce › DANG Lifestyle (Owner, Admin; Editors on drops)

- **Drops:** product launches; active, expired or draft. Create or edit, with products and images.
- **Testers:** members apply to test a product. Each has interests (skincare, hair, body, fragrance) and skin type. Statuses: pending, selected, rejected.
- **Feedback:** testers' feedback, including **"would buy": yes, no or maybe**.

**By role:** Editors manage drops. Tester and feedback lists are member data (Owner and Admin).

**Backend needs:** drops and products; tester applications and selection; feedback with summaries.

### 5.10 Directory (Owner, Admin, Editor)

Members list their businesses (up to 5).

- **Tabs:** Businesses, Verification, Services.
- **Businesses:** verified, unverified or archived (rejected ones never show here).
  - Actions: verify, remove the tick, archive, restore (comes back unverified), **delete** (type DELETE; Admin and above), message the owner.
- **Verification queue:** pending, needs changes, rejected; a "waiting more than N days" filter.
  - Actions: verify, **ask for changes** (with a note she sees), reject.
- **Services** (the list members pick from): official, suggested (typed by members) or retired.
  - Actions: add, rename, move, **merge** (usage counts combine), retire, delete, make official, reject a suggestion.
- **Every directory decision is audited.**

**Backend needs:**
- Businesses with verification states and notes to the owner.
- A services taxonomy with merge, keeping usage counts.
- Audit entries.

### 5.11 Payments & Revenue (Owner; Admin without billing)

- **Overview:** revenue KPIs and a chart for a date range (today, 7, 30 or 90 days, custom) vs the previous equal period.
  - Revenue sources: membership, course, event.
  - Providers: Paystack, Flutterwave, Stripe.
- **Plans:**
  - Price, monthly or annual.
  - **Access rules:** community, live sessions, leaderboard, Inner Circle.
  - Status: active, inactive, draft. Create and edit.
- **Subscribers:**
  - Subscription statuses: active, past due, cancelling at period end, expired, cancelled.
  - Subscription page: timeline, **cancel** (at period end or immediately), **change plan** (now or at next renewal).
- **Transactions:** successful, pending, failed, refunded. Receipts. **Export report** to CSV.
- **Billing** (DANG's own account and payouts) is **Owner only**.

**Backend needs:**
- Provider webhooks.
- Plans with access rules.
- Subscriptions, with the state machine above.
- Transactions and refunds, receipts (PDF), exports.
- Revenue aggregates by range.

### 5.12 Communications (Owner, Admin; Moderators on support; Editors on Help Centre)

Tabs: **Announcements**, **Support**, **Help Centre**.

**Announcements:**
- **Audience:** all members, chosen tiers (with counts), or one space.
- **Channels:** push, in-app, email. Push is cut to two lines.
- **Opens:** where tapping takes her (a screen in the app, or a pasted link).
- Optional image (JPG or PNG under 2 MB).
- **Send now** (confirmed), or **schedule** with a zone ("each member's local time").
  - A scheduled one can be undone, back to a draft.
  - A failed send shows Retry.
- Sent announcements are read-only, with "Duplicate as draft".
- **Statuses:** draft, scheduled, sent.
- **By role:** Editors write drafts; Admins send.

**Support** (tickets from members):
- **Scopes:** All (updated in the last 7 days), Unassigned, Mine, Resolved.
- **Statuses:** open, waiting on member, resolved. Priority: high, normal, low.
- **Ticket page:**
  - **Reply:** sets "waiting on member".
  - **Internal note:** members never see it; doesn't change the status.
  - Attachments, assignee.
- **Overdue tickets** appear in the Urgent panel.
- **By role:** Moderators can reply, but not see payment details.

**Help Centre:**
- Categories.
- Questions: drag to reorder, edit inline.
- **Publishing needs a question and an answer.**

**Backend needs:**
- Announcements with audience resolution, scheduling, multi-channel delivery and failure states.
- Tickets, with replies, internal notes, attachments, assignment, SLA.
- Help Centre CRUD and order.

### 5.13 Leaderboard — Rewards & Gamification (Owner, Admin; Editors on copy)

- **Points rules:**
  - Categories: community, events, challenges, learning.
  - Frequency: per action, per day, per week, once.
  - Optionally **take the points back if a moderator removes the content.**
- **Challenges:**
  - Types: personal growth, virtual, in person.
  - Goals: actions, streak, posts, events.
  - Statuses: draft, published, active, ended.
- **Badges:** common, rare, legendary.
- **Board:** monthly standings; rank movement and streaks.
- **Share Top 3:** a podium image and a public link (`/share/leaders/YYYY-MM`) for social media. Link previews need an og:image of the card from the backend.

**Backend needs:**
- Rule engine for points.
- Challenges with progress.
- Badges.
- Monthly standings.
- Public share page and og:image.

### 5.14 Messages (all staff)

- Direct messages with **members** or **teammates**.
- Other screens open a thread directly: Inner Circle "message privately", member profiles, directory "message the owner".
- Unread badge; mute a thread; opening marks it read.

**Backend needs:** DM threads (admin↔member, admin↔admin), realtime, unread counts, mute.

### 5.15 Notifications (own)

The admin's notification feed, with categories, read state and preferences.

### 5.16 Profile dialog (all staff)

Opened from the avatar, with four panels:
- **My account** (section 4.1).
- **Inbox** and **Urgent** (section 4.4).
- **Log out.**

### 5.17 Settings (Owner, Admin)

Tabs: **General**, **Admins**, **Safety**, **Data**, **Audit log**.

- **General:** community name, tagline, support email, time zone, default tab, welcome message (sent from the Owner an hour after someone joins), guidelines. Text saves on blur; pickers and toggles save at once.
- **Admins:** section 2.2.
- **Safety:**
  - Crisis detector sensitivity (off, low, medium, high).
  - **Who is alerted** when a signal is raised, and "also alert the Owner".
  - Crisis phrases.
  - **Support lines** (per region; these are what "Send the support resources" sends).
  - **Report reasons** members pick from: add, rename (renames existing reports too), switch off, drag to reorder. "Something else" stays last.
- **Data:**
  - **Exports:** members, posts, events or payments; CSV or JSON; a date range. They are emailed, with a download for 24 hours.
  - **Erasure requests:** due a month after asking, with overdue counts. A preview shows what is deleted and what stays (payments kept 6 years, anonymised). Erase by typing ERASE.
- **Audit log:** section 4.2.

**Every change in Settings is audited.**

---

## 6. How the modules connect

| From | To | What happens |
|---|---|---|
| Content reply removed or warned | Moderation › Action log | A log line, and a warning added to her count (third suspends) |
| Moderation suspend or ban | Members | Her account status changes |
| Settings › Safety support lines | Crisis and Anonymous | What "Send the support resources" sends |
| Settings › Safety report reasons | Reports | The reasons members pick and moderators filter by |
| Settings › Safety crisis phrases | Crisis | What raises a signal |
| Unmask (Crisis or Anonymous) | Action log + Settings › Audit log + email to the Owner | Permanent record |
| Inner Circle "message privately", member profile, directory owner | Messages | Opens or starts a DM |
| Inner Circle meeting published | Inner Circle › Schedules | Appears in the list |
| Points rule "take back if removed" | Moderation remove | Points reversed |
| Anonymous past 6 hours, overdue ticket, urgent crisis | Profile › Urgent | Red dot on the avatar |
| Plan access rules | Content tiers, Inner Circle, live sessions, leaderboard | What a member can open |

---

## Appendix A — where the current API differs from the designs

What the published API (`/docs-json`) does today, for the items that don't match the designs above:

| Topic | Designs | Current API |
|---|---|---|
| Role names | Owner, Admin, Moderator, Editor | `SUPER_ADMIN`, `ADMIN`, `MODERATOR`, `EDITOR` (Owner = `SUPER_ADMIN`) |
| Who can invite an Admin | Owner and Admin ("Admins can invite and remove other admins") | Owner only. Admins can invite and change Moderators and Editors only. |
| Unmask | Any moderation role, with reason, typed UNMASK, Owner emailed | **Owner only** (`PATCH /posts/{id}/unmask`), plus a two-factor check |
| Assigning cases to others | Owner only | Assignee must be a Moderator, Admin or Owner. Who may assign is not stated. |
| Password reset | Email code (OTP screen), then a new password | Admins get an emailed **link** (`/reset-password?token=…`); members get a code |
| Two-step sign-in | Emailed code | Same, plus an optional authenticator app (TOTP) |
| Module admin endpoints | All modules above | Published so far: admin auth, Settings (general, admins, invites, safety, report reasons, data, audit), posts moderation (reports, approve, reject, pin, unmask), spaces. Not yet: members, crisis signals, report cases, content, events, Learning Hub, commerce, directory admin, payments, communications, Inner Circle, rewards admin. |
| `GET /admin/auth/me` and `GET /auth/sessions` | Name, role, avatar, two-factor; device list | Responses not documented |
| CORS | — | Only `http://localhost:3000` allowed; staging and production domains need adding |

Each row needs a decision: change the designs, or change the API.
