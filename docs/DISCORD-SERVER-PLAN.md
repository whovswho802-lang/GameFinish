# GameFinish Discord Server — Blueprint

## Roles (top to bottom)
- **Admin** — red; full permissions; server owner + trusted maintainers.
- **Moderator** — blue; manage messages, kick/timeout, manage threads.
- **Developer** — green; access to #dev-* channels, manage webhooks.
- **Tester** — purple; access to #beta-testing and #bug-reports.
- **Supporter** — gold; cosmetic, for donors/patrons.
- **Member** — default; standard channels.
- **Muted** — grey; read-only (timeout fallback).

## Categories & Channels

### 📌 START HERE (read-only for @Member)
- `#welcome` — intro + rules + invite to say hi.
- `#rules` — community rules (read-only).
- `#announcements` — releases & important news (Admin only post).
- `#roles` — reaction-role picker (Support/Updates/Pings).

### 💬 COMMUNITY
- `#general` — main chat.
- `#introductions` — say hello.
- `#off-topic` — non-GameFinish chat.
- `#screenshots` — share your library/stats.
- `#suggestions` — ideas (with upvote reactions).

### 🎮 GAMEFINISH
- `#gamefinish-chat` — app discussion.
- `#feature-requests` — structured requests.
- `#bug-reports` — use a template (OS, version, steps).
- `#showcase` — your setup, overlays, stats.
- `#help` — support questions.
- `#faq` — pinned answers (read-only).

### 🧪 BETA / DEV (gated: @Tester, @Developer)
- `#beta-testing` — test builds.
- `#dev-log` — changelog feed (webhook).
- `#dev-chat` — internal dev discussion.

### 🔊 VOICE
- `General VC`
- `Gaming VC` (with status text)
- `Focus / Study VC`
- `Stream Room` (screen share)

### 🛠 STAFF (gated: @Moderator, @Admin)
- `#staff-chat`
- `#mod-log` (webhook)
- `#reports`

## Permission Matrix (key rules)
- `@everyone`: View channels, Read history, Add reactions, Use external emoji. No @everyone/@here, no file upload outside media channels.
- `#announcements`, `#rules`, `#faq`, `#welcome`: `@everyone` can read, only Admin/Mod post.
- `#bug-reports`, `#feature-requests`: threads enabled, slowmode 30s.
- Beta/Dev/Staff categories: deny `@everyone` view; allow specific roles.
- Voice: `@everyone` connect; `Stream Room` screen-share to @Supporter+.
- `@Muted`: deny Send Messages + Add Reactions everywhere, allow Read.

## Onboarding Copy
**#welcome**
> Welcome to **GameFinish** — the local-first story tracker for finishing your games.
> 1️⃣ Read #rules  2️⃣ Grab roles in #roles  3️⃣ Say hi in #introductions
> Track the hours. Plan the journey. Finish the main story.

**#rules** (short)
> 1. Be kind — no harassment or hate.
> 2. Keep it on-topic per channel.
> 3. No piracy, cracks, or game-content sharing.
> 4. No spam, self-promo, or DM ads without staff approval.
> 5. Bug reports go in #bug-reports with the template.
> 6. Follow Discord ToS. Staff decisions are final.

**Bug report template**
> **App version:**  **Windows:**  **What happened:**  **Steps to reproduce:**  **Expected vs actual:**  **Logs/screenshots:**

## Moderation Notes
- AutoMod: block invites + common slurs; flag mass-mentions.
- Raid protection: verification level High, 10-min account age.
- Logging bot recommended for #mod-log.

## Setup Checklist
- [ ] Create roles in order above.
- [ ] Create categories + channels with the permission overrides.
- [ ] Post #welcome, #rules, #faq content.
- [ ] Add reaction roles in #roles.
- [ ] Configure AutoMod + verification level.
- [ ] Invite staff, assign roles.
- [ ] Add logging bot + dev-log webhook.
