# 🤖 Discord Ticket Bot — Agent Documentation

## 📌 Overview

Full-featured Discord ticket bot built with **Node.js** and **discord.js (latest)**.  
Uses **Discord Components V2** (no embeds), **MongoDB (mongoose)** for persistence.  
Matches the full feature set of TicketTool.xyz — the #1 Discord support bot.

---

## 🚀 Full Feature List

| Feature | Status |
|---|---|
| Ticket panel (5 categories, Components V2) | ✅ |
| Modal intake form (subject + description on open) | ✅ |
| Per-category + global counters | ✅ |
| Ticket creation with perm management | ✅ |
| Staff claim system (points-based) | ✅ |
| Archive/close (no delete on close) | ✅ |
| Admin control panel post-close | ✅ |
| PDF + HTML transcript via puppeteer | ✅ |
| Ticket reopen | ✅ |
| Permanent delete button | ✅ |
| Manual channel deletion cleanup | ✅ |
| Standardized logging | ✅ |
| Staff points system | ✅ |
| `/adduser` & `/removeuser` | ✅ |
| `/rename` & `/move` | ✅ |
| `/alert` — ping ticket owner | ✅ |
| `/close [reason]` — slash command close | ✅ |
| `/new` — open ticket on behalf of user | ✅ |
| `/stats` — aggregate statistics | ✅ |
| Auto-close (inactive tickets after N hours) | ✅ |

---

## ⚙️ Configuration (`.env` & `config.js`)

The bot uses environmental variables via a `.env` file, which are then mapped to a centralized `config.js` object.

### 1. `.env` File
Create a `.env` file in the root directory:

```env
DISCORD_TOKEN=MTQ...
MONGO_URI=mongodb+srv://...

CATEGORY_HELP=149...
CATEGORY_ADMIN=149...
CATEGORY_ORDERS=149...
CATEGORY_COMPLAINT=149...
CATEGORY_STAFF_COMPLAINT=149...

STAFF_ROLES=149...,149...
LOG_CHANNEL=149...
TRANSCRIPT_CHANNEL=149...

AUTO_CLOSE_HOURS=48
CLIENT_ID=147...
GUILD_ID=137...
PREFIX=!
```

### 2. `config.js`
All code imports this file (`const config = require('./config')`) to access settings safely.

> ⚠️ Fill in all IDs in `.env` before running.

---

## 🗄️ Database (MongoDB)

### Schemas

#### `Counter`
- `category` (unique) — either a category key (`help`, etc.) or `"global"`
- `count` — auto-incremented integer
- **`Counter.nextCount(category)`** — atomic upsert increment (no race conditions)

#### `Ticket`
- `ticketNumber` — global sequential number (`#0001`, `#0002`, …)
- `userId` — Discord user ID of the ticket creator
- `channelId` — Discord channel ID
- `category` — one of: `help`, `admin`, `orders`, `complaint`, `staff_complaint`
- `subject` — from the intake modal (short text)
- `description` — from the intake modal (paragraph text)
- `claimedBy` — userId of the staff member who claimed the ticket
- `status` — `"open"` | `"closed"`
- `createdAt`, `closedAt`



---

## 🎫 Ticket Creation Flow (Modal Intake)

1. User clicks a **panel category button** (e.g. `ticket_help`)
2. `interactionCreate.js` intercepts → shows a **`ModalBuilder`** with:
   - **Subject** (short text, max 100 chars)
   - **Description / Details** (paragraph, max 1000 chars)
3. User submits the modal → `createTicketFromModal()` is called
4. Bot checks: does user already have an **open** ticket in this category?
   - ✅ Yes → reject with ephemeral link to existing ticket
   - ❌ No → continue
5. Increment **per-category** counter → channel name `ticket-N`
6. Increment **global** counter → ticket number `#XXXX`
7. Create channel under the correct Discord category with:
   - `@everyone` → `ViewChannel: deny`
   - Ticket creator → `ViewChannel + SendMessages + ReadMessageHistory: allow`
   - All `staffRoles` → `ViewChannel + SendMessages + ReadMessageHistory: allow`
8. Save `Ticket` document (status: `open`, subject, description)
9. Send `OPEN` log to `logChannel`
10. Send **V2 welcome container (Embed-like gray style)** inside the ticket channel:
    - Ticket number, category, user mention
    - Subject + description from the form
    - Staff role mentions + greeting
11. Send **staff action buttons inside the same container** (Claim + Close), not as a separate message

> UI note: when this doc says “Embed-like”, it means **Components V2 containers** styled to look like the Discord embed gray card (e.g. `ContainerBuilder().setAccentColor(0x2b2d31)`), not real embeds.

---

## 🔐 Permissions

| Who | On Open | On Close (Archive) | On Re-Open |
|---|---|---|---|
| @everyone | ❌ hidden | ❌ hidden | ❌ hidden |
| Ticket Creator | ✅ view + send | ❌ null (reset) | ✅ restored |
| Staff roles | ✅ view + send | ✅ still visible | ✅ still visible |

> Setting permissions to `null` means the channel falls back to category/server defaults — the user loses access without an explicit deny entry that would cascade issues.

---

## 🔒 Close System (Archive Mode)

> **Tickets are NEVER deleted by the bot on close — only archived.**

Close can be triggered two ways — **both behave identically**:
- `ticket_close` button → `CloseTicketButton.js`
- `/close [reason]` slash command → `commands/close.js`

Both paths:
1. **Staff-only check** — must have a role from `config.staffRoles` or Administrator
2. **Status check** — rejects if ticket is not `status: 'open'` in DB
3. References captured **before** `setTimeout` (avoids stale closures on reopen→close cycles)
4. Replies "archiving in 5 seconds…" as an **Embed-like V2 container card**
5. After 5 seconds (**Independent try/catch blocks prevent Discord rate limits from breaking the flow**):
   - Sets owner perms to `null` (ViewChannel, SendMessages, ReadMessageHistory)
   - Renames channel → `closed-XXXX` (Safe against 2-per-10-min rename rate limits)
   - Updates DB: `status: 'closed'`, `closedAt: now`
   - Sends `CLOSE` log
   - Posts **Admin Control Panel** (Simple text + 3 horizontal ActionRow buttons: Open, Transcript, Delete like Ticket Tool)

---



---

## 🎛️ Admin Control Panel (Post-Archive)

Appears in the ticket channel after every close. Displays text `Ticket Closed By:` followed by 3 horizontal gray buttons with emojis:

### 🔓 `ticket_open` (`OpenTicketButton.js`)
- Staff & Admin only
- **Clears the admin panel buttons** immediately (`message.edit({ components: [] })`) — prevents double-press across reopen/close cycles
- Restores owner perms (ViewChannel, SendMessages, ReadMessageHistory)
- Renames channel: `closed-N` → `ticket-N`
- Updates DB: `status: 'open'`, `closedAt: null`
- Logs `OPEN` action

### 📄 `ticket_transcript` (`TranscriptButton.js`)
- Staff & Admin only
- Fetches **all messages** (paginated, 100 at a time)
- Builds per-user message counts (bots excluded)
- Generates **HTML** via `discord-html-transcripts`
- Converts to **PDF** via `puppeteer` (headless Chromium)
- Sends **both** `.html` and `.pdf` files to `config.transcriptChannel` with an **Embed-like V2 container card**
- Sends an **Embed-like V2 container message inside the ticket channel** indicating a transcript was created (and optionally where it was posted)
- Ephemerally confirms to the requesting staff member (confirmation is also Embed-like V2 style if not purely ephemeral text)

> ⚠️ Puppeteer downloads Chromium (~300 MB). Ensure host has sufficient disk space and RAM (≥512 MB free).

### ⛔ `ticket_delete` (`DeleteTicketButton.js`)
- Staff & Admin only
- Sends a 3-second warning as an **Embed-like V2 container card**, then **permanently deletes** the channel
- `channelDelete.js` event fires automatically → cleans up MongoDB record

---

## 🗑️ Manual Deletion Detection (`events/channelDelete.js`)

If a ticket channel is manually deleted by any staff member:
1. Bot detects `channelDelete` event
2. Looks up the channel ID in MongoDB
3. If found → removes the DB record (user can open a new ticket)
4. Sends a `DELETE` log to `logChannel`

---

## 📋 Logging Format (`utils/ticketLogger.js`)

Every ticket action logs to `config.logChannel`:

```
🟢/🔴/⚫ Ticket Log
> Ticket: #0007
> Category: `help`
> Action: `OPEN` / `CLOSE` / `DELETE`
> By: @User
> Channel: #ticket-channel
> Time: [Discord timestamp]
```

Ticket numbers are zero-padded to 4 digits (`#0001`, `#0042`).

> Logging UI note: logs are sent as **Embed-like V2 container cards** (Components V2), not real embeds.

---

## 👤 Claim System (`ClaimTicketButton.js`)

- Staff only (`config.staffRoles`)
- Ticket must be `status: 'open'` in DB
- **In-memory lock map** (`claimLocks`) prevents race-condition double-claims **before** the button is disabled
- Disables the Claim button on the message
- Adds 1 point to staff member via `PointsManager`
- Saves `claimedBy: userId` to the Ticket document
- Renames channel to `claimed-by-<username>`
- Sends a V2 container confirmation in the ticket channel (Embed-like gray style)

---

## 🔄 Auto-Close System (`jobs/autoClose.js`)

Background job that runs every **30 minutes** (started in `index.js` on `ready`).

- Finds all tickets with `status: 'open'`
- For each: fetches the 1 most recent message
- If last message is older than `config.autoCloseHours` hours (default: 48) → auto-archives
- Same archive flow as manual close: perms reset, channel renamed, DB updated, log sent, admin panel posted
- Logged as "🤖 Auto-Close" in the log channel

---

## 🛠️ Slash Commands

### Ticket Commands

| Command | File | Description |
|---|---|---|
| `/new <category> [@user] [subject]` | `commands/new.js` | Staff: open ticket on behalf of user |
| `/close [reason]` | `commands/close.js` | Staff: archive current ticket with optional reason |
| `/alert [message]` | `commands/alert.js` | Staff: ping ticket owner with reminder |
| `/stats` | `commands/stats.js` | Show aggregate ticket statistics (V2 Container) |

### User Management

| Command | File | Description |
|---|---|---|
| `/adduser @user` | `commands/adduser.js` | Grant a user access to the current ticket channel |
| `/removeuser @user` | `commands/removeuser.js` | Revoke a user's access from the current ticket channel |

### Channel Management

| Command | File | Description |
|---|---|---|
| `/rename <name>` | `commands/rename.js` | Rename the current ticket channel |
| `/move <category>` | `commands/move.js` | Move the ticket to a different Discord category |

### Points System

| Command | File | Description |
|---|---|---|
| `/mypoints` | `commands/mypoints.js` | View your own points |
| `/staffpoints @user` | `commands/staffpoints.js` | View another staff member's points |
| `/staffrank` | `commands/staffrank.js` | View the full staff leaderboard |
| `/increasepoints @user <amount>` | `commands/increasepoints.js` | Admin: add points to a user |
| `/decreasepoints @user <amount>` | `commands/decreasepoints.js` | Admin: remove points from a user |

### Utility

| Command | File | Description |
|---|---|---|
| `/setup` | `commands/setup.js` | Post the ticket panel in the current channel |
| `/tickethelp` | `commands/tickethelp.js` | List all ticket system commands |

---

## 📁 Project Structure

```
TicketSystem/
├── commands/
│   ├── setup.js            ← /setup (post panel)
│   ├── tickethelp.js       ← /tickethelp (command list)
│   ├── adduser.js          ← /adduser @user
│   ├── removeuser.js       ← /removeuser @user
│   ├── rename.js           ← /rename <name>
│   ├── move.js             ← /move <category>
│   ├── alert.js            ← /alert [message]
│   ├── close.js            ← /close [reason] (+ rating DM)
│   ├── new.js              ← /new <category> [@user]
│   ├── stats.js            ← /stats (V2 Container)
│   ├── mypoints.js
│   ├── staffpoints.js
│   ├── staffrank.js
│   ├── increasepoints.js
│   └── decreasepoints.js
├── components/
│   └── Button/
│       ├── ClaimTicketButton.js    ← staffButton (claim + points)
│       ├── CloseTicketButton.js    ← ticket_close (archive + rating DM)
│       ├── OpenTicketButton.js     ← ticket_open (reopen)
│       ├── TranscriptButton.js     ← ticket_transcript (PDF + HTML)
│       └── DeleteTicketButton.js   ← ticket_delete (permanent delete)
├── events/
│   ├── ready.js
│   ├── interactionCreate.js  ← slash cmds, modal submit, buttons, rate_ routing
│   ├── TicketEvent.js        ← ⚠️ DISABLED (no-op)
│   └── channelDelete.js      ← manual deletion cleanup
├── handlers/
│   ├── commandHandler.js
│   ├── eventHandler.js       ← skips events with disabled: true
│   └── ComponentsHandler.js
├── jobs/
│   └── autoClose.js          ← 30-min interval auto-close job
├── models/
│   ├── Ticket.js    ← ticketNumber, userId, channelId, category, subject,
│   │                   description, claimedBy, status, createdAt, closedAt
│   └── Counter.js   ← per-category + global counters
├── utils/
│   ├── ticketCreator.js         ← legacy (unused for new flow)
│   ├── createTicketFromModal.js ← modal-based ticket creation + V2 welcome
│   └── ticketLogger.js          ← standardized log formatter
├── database/
│   ├── db.js
│   ├── models/Points.js
│   └── Functions/PointsManager.js
├── .env            ← DISCORD_TOKEN, MONGO_URI, and all IDs
├── config.js       ← central config mapper
├── index.js        ← client init, handlers, autoClose interval
└── agent.md        ← this file
```

---

## ▶️ How to Run

```bash
npm install

# 1. Fill in .env with all required IDs:
# - DISCORD_TOKEN & MONGO_URI
# - All 5 category Discord category IDs
# - staffRoles (comma-separated IDs)
# - logChannel, transcriptChannel (optional)
# - clientId, guildId
# - autoCloseHours (default: 48)

# 2. Run the bot:
node .
```

---

## ⚠️ Troubleshooting

| Problem | Fix |
|---|---|
| Bot not creating tickets | Check `Manage Channels` permission + correct category IDs in `.env` |
| Modal not appearing | Ensure the button customId is in the `PANEL_CATEGORIES` map in `interactionCreate.js` |
| MongoDB not working | Verify `MONGO_URI` in `.env` |
| Buttons not responding | Check `interactionCreate` event is loaded + ComponentsHandler loaded |
| Tickets not archiving | Ensure bot has `Manage Roles` + `Manage Channels` permissions |
| Modal not appearing | Ensure the button customId is in the `PANEL_CATEGORIES` map in `interactionCreate.js` |
| Transcript PDF blank | Ensure `puppeteer` installed and host has ≥512 MB RAM free |
| Puppeteer sandbox error | `--no-sandbox` flag already included in `TranscriptButton.js` |
| Auto-close not firing | Check `AUTO_CLOSE_HOURS` in `.env` and `GUILD_ID` is correct |
| `channelDelete` not firing | Ensure `GatewayIntentBits.Guilds` is in `index.js` intents |
| Missing Admin Buttons on re-close | Fixed via independent try/catch blocks in `close.js` safeguarding against Discord channel rename rate limits. |

---

## ✅ Requirements

- Node.js (latest LTS)
- discord.js (latest, with Components V2 support)
- MongoDB (local or Atlas)
- mongoose
- discord-html-transcripts
- puppeteer (downloads Chromium ~300 MB on first install)
- dotenv

---

🔥 This bot is **clean, scalable, and production-ready** — modal intake forms, auto-close, 10+ slash commands, PDF + HTML transcripts, full logging, staff-only controls, and a complete admin control panel on every closed ticket.
