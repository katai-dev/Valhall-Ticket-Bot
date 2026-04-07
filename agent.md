# 🤖 Discord Ticket Bot — Agent Documentation

## 📌 Overview

Full-featured Discord ticket bot built with **Node.js** and **discord.js (latest)**.  
Uses **Discord Components V2** (no embeds), **MongoDB (mongoose)** for persistence.

---

## 🚀 Core Features

### 🎟️ Ticket Panel (Container V2)

- **SKILL REQUIREMENT**: Uses `usecontainer` skill — `ContainerBuilder`, `TextDisplayBuilder`, etc. with `MessageFlags.IsComponentsV2`. No `EmbedBuilder` anywhere.
- Categories:
  | Button        | Category Key    | Display Label  |
  |---------------|-----------------|----------------|
  | ticket_help   | help            | مساعدة         |
  | ticket_admin  | admin           | الإدارة        |
  | ticket_orders | orders          | Verify         |
  | ticket_complaint | complaint    | شكوى           |
  | ticket_staff_complaint | staff_complaint | شكوى إداري |

---

## ⚙️ Configuration (`config.json`)

```json
{
  "categories": {
    "help": "CATEGORY_ID",
    "admin": "CATEGORY_ID",
    "orders": "CATEGORY_ID",
    "complaint": "CATEGORY_ID",
    "staff_complaint": "CATEGORY_ID"
  },
  "staffRoles": ["ROLE_ID"],
  "logChannel": "CHANNEL_ID",
  "transcriptChannel": "CHANNEL_ID",
  "clientId": "BOT_CLIENT_ID",
  "guildId": "YOUR_GUILD_ID"
}
```

> ⚠️ **`transcriptChannel`** must be filled in with a real channel ID for the PDF transcript system to work.

---

## 🗄️ Database (MongoDB)

### Schemas

#### `Counter`
- `category` (unique) — either a category key (`help`, etc.) or `"global"`
- `count` — auto-incremented integer
- **`Counter.nextCount(category)`** — atomic increment helper (upserts)

#### `Ticket`
- `ticketNumber` — global sequential number used in logs (`#0001`, `#0002`, …)
- `userId` — Discord user ID of ticket creator
- `channelId` — Discord channel ID
- `category` — one of the category keys
- `status` — `"open"` | `"closed"`
- `createdAt`, `closedAt`

---

## 🎫 Ticket Creation Flow

1. User clicks a category button
2. Bot checks: does user already have an **open** ticket in this category?  
   - ✅ Yes → reject (ephemeral)  
   - ❌ No → continue
3. Increment **per-category** counter (`Counter.nextCount(categoryType)`) → channel name `ticket-N`
4. Increment **global** counter (`Counter.nextCount('global')`) → ticket number `#XXXX`
5. Create channel under the correct Discord category
6. Give staff roles `ViewChannel + SendMessages + ReadMessageHistory`
7. Save `Ticket` document (status: `open`)
8. Send `OPEN` log to log channel
9. **Send welcome message directly from `ticketCreator.js`** — mentions `@user` and `@staffRoles` via `interaction.user`

> ℹ️ **Note:** `events/TicketEvent.js` is now a disabled no-op. Welcome messages are sent inside `utils/ticketCreator.js` where `interaction.user` is directly available (no audit log lookup needed).

---

## 🔐 Permissions

| Who           | On Open | On Close (Archive) | On Re-Open |
|---------------|---------|-------------------|------------|
| @everyone     | ❌ hidden | ❌ hidden       | ❌ hidden  |
| Ticket Creator| ✅ view + send | ❌ null (reset) | ✅ restored |
| Staff roles   | ✅ view + send | ✅ still visible | ✅ still visible |

---

## 🔒 Close System (Archive Mode)

> **Tickets are NEVER deleted by the bot on close — only archived.**

When `ticket_close` button is pressed:
1. **Staff-only check** — only staff roles or Administrators can close.
2. Bot replies "archiving in 5 seconds…"
3. After 5 seconds:
   - ✖️ Sets `ViewChannel`, `SendMessages`, `ReadMessageHistory` to `null` for the ticket **owner**.
   - 🏷️ Renames channel to `closed-XXXX`
   - Updates DB: `status: "closed"`, `closedAt: now`
   - Sends `CLOSE` log to log channel
   - **Sends the Admin Control Panel** (3 buttons: Open, Transcript, Delete)

---

## 🎛️ Admin Control Panel (Post-Archive)

After a ticket is closed, an admin panel appears with 3 buttons:

### 🟢 `ticket_open` — `OpenTicketButton.js`
- **Staff & Admin only**
- Restores `ViewChannel`, `SendMessages`, `ReadMessageHistory` for the ticket creator
- Renames channel back from `closed-` prefix → `ticket-N`
- Updates DB: `status: "open"`, `closedAt: null`
- Logs `OPEN` action

### 📄 `ticket_transcript` — `TranscriptButton.js`
- **Staff & Admin only**
- Fetches **all messages** in the ticket channel (paginated, 100 at a time)
- Counts per-user message volume (bots excluded)
- Generates an **HTML transcript** via `discord-html-transcripts`
- Renders the HTML to a **multi-page PDF** via `puppeteer` (headless Chromium)
- Sends the PDF + a summary card to `config.transcriptChannel` with:
  - Ticket number, channel name, category
  - Owner mention
  - Who generated it
  - Timestamp
  - Per-user message counts (sorted descending)
- Replies ephemerally to the staff member with a success confirmation

> ⚠️ **Puppeteer** downloads Chromium (~300 MB). Ensure your host has sufficient disk space and RAM (≥512 MB free).

### 🔴 `ticket_delete` — `DeleteTicketButton.js`
- **Staff & Admin only**
- Sends a 3-second warning message, then **permanently deletes** the channel
- The `channelDelete.js` event fires automatically and cleans up MongoDB

---

## 🗑️ Manual Deletion Detection

> **`events/channelDelete.js`** handles this.

If a ticket channel is **manually deleted** by a staff member:
1. Bot detects the `channelDelete` event
2. Looks up the channel ID in MongoDB
3. If found → **removes the DB record** (so user can open a new ticket)
4. Sends a `DELETE` log to the log channel

---

## 📋 Logging Format

Every ticket action sends a standardized log to `config.logChannel`:

```
🟢/🔴/⚫ Ticket Log
> Ticket: #0007
> Category: `help`
> Action: `OPEN` / `CLOSE` / `DELETE`
> By: @User
> Channel: #ticket-channel
> Time: [Discord timestamp]
```

Ticket numbers are zero-padded to 4 digits (e.g. `#0001`, `#0042`).

---

## 🔘 Button System

### ❌ `ticket_close`
- **Staff & Admin only**
- Archives the channel (see Close System above)
- Sends Admin Control Panel post-archive

### 👤 `staffButton` (Claim)
- Staff only
- Ticket must be explicitly open in the database (`status === 'open'`) to be claimed.
- Renames channel, adds points, sends V2 container confirmation
- Disables the Claim button via in-memory lock to prevent double-claims

### 🟢 `ticket_open`
- Staff only
- Reopens an archived ticket (see Admin Control Panel above)

### 📄 `ticket_transcript`
- Staff only
- Generates & sends a PDF transcript (see Admin Control Panel above)

### 🔴 `ticket_delete`
- Staff only
- Permanently deletes the ticket channel (see Admin Control Panel above)

---

## ✨ Extra Features

- Duplicate ticket prevention (per user, per category, status `open`)
- Full error handling (`try/catch`) everywhere
- Atomic counter increments (no race conditions on concurrent ticket opens)
- Tickets never auto-deleted on close — always archived first
- PDF transcripts with participant summaries

---

## 📁 Project Structure

```
TicketSystem/
├── commands/
│   ├── setup.js            ← /setup slash command (ticket panel)
│   └── ...
├── components/
│   └── Button/
│       ├── ClaimTicketButton.js     ← staffButton (claim)
│       ├── CloseTicketButton.js     ← ticket_close → spawns admin panel
│       ├── OpenTicketButton.js      ← ticket_open (reopen archived)
│       ├── TranscriptButton.js      ← ticket_transcript (PDF generator)
│       └── DeleteTicketButton.js    ← ticket_delete (permanent delete)
├── database/
│   ├── db.js
│   └── Functions/
│       └── PointsManager.js
├── events/
│   ├── ready.js
│   ├── interactionCreate.js  ← main ticket logic
│   ├── TicketEvent.js        ← ⚠️ DISABLED (no-op, welcome moved to ticketCreator.js)
│   └── channelDelete.js      ← manual deletion cleanup
├── handlers/
│   ├── commandHandler.js
│   ├── eventHandler.js       ← skips events with disabled: true
│   └── ComponentsHandler.js
├── models/
│   ├── Ticket.js    ← ticketNumber, userId, channelId, category, status
│   └── Counter.js   ← per-category + global counters
├── utils/
│   ├── ticketCreator.js   ← ticket creation + welcome message (mentions @user)
│   └── ticketLogger.js    ← standardized log formatter
├── config.json
├── index.js
└── agent.md
```

---

## ▶️ How to Run

```bash
npm install
# Fill in .env:
# DISCORD_TOKEN=...
# MONGO_URI=...
# Fill in config.json:
# - All category IDs
# - staffRoles
# - logChannel
# - transcriptChannel  ← NEW: channel where PDFs are sent
node .
```

---

## ⚠️ Troubleshooting

| Problem | Fix |
|---------|-----|
| Bot not creating tickets | Check `Manage Channels` permission + category IDs in `config.json` |
| MongoDB not working | Verify `MONGO_URI` in `.env` |
| Buttons not responding | Check `interactionCreate` event is loaded |
| Tickets not archiving | Ensure bot has `Manage Roles` / `Manage Channels` permission |
| channelDelete not firing | Make sure `GatewayIntentBits.Guilds` is in `index.js` intents |
| Transcript PDF blank/error | Ensure `puppeteer` installed (`npm install puppeteer`) and host has enough RAM |
| Transcript channel not found | Fill in `transcriptChannel` ID in `config.json` |
| Puppeteer sandbox error | Add `--no-sandbox` flag (already included) — common on Linux VPS |

---

## ✅ Requirements

- Node.js (latest LTS)
- discord.js (latest)
- MongoDB (local or Atlas)
- mongoose
- discord-html-transcripts
- puppeteer (downloads Chromium ~300 MB on first install)

---

🔥 This bot is **clean, scalable, and production-ready** — archives instead of deleting, PDF transcripts, full logging, staff-only controls, and a complete admin control panel on every closed ticket.
