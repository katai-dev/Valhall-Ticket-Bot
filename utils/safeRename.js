/**
 * Per-channel rename tracker.
 * Discord allows at most 2 name changes per 10 minutes per channel.
 * We track them ourselves so we NEVER send a 3rd rename to discord.js —
 * which would create a queued retry that blocks ALL PATCH /channels/:id
 * requests (including category moves) for up to 10 minutes.
 */
const renameHistory = new Map(); // channelId → [timestamps]
const RATE_LIMIT_WINDOW = 10 * 60 * 1000; // 10 minutes
const MAX_RENAMES_PER_WINDOW = 2;

/**
 * Attempt to rename a channel, skipping if Discord's rate limit would be hit.
 * Uses a pre-check to avoid queueing rate-limited requests in discord.js,
 * which would block all subsequent channel edits.
 *
 * @param {import('discord.js').GuildChannel} channel
 * @param {string} newName
 */
async function safeRename(channel, newName) {
    const now = Date.now();
    const channelId = channel.id;

    // Clean up old timestamps outside the window
    const history = (renameHistory.get(channelId) || []).filter(t => now - t < RATE_LIMIT_WINDOW);

    // Pre-check: if we've already used up the rate limit, skip entirely.
    // This prevents discord.js from queueing a retry that blocks other ops.
    if (history.length >= MAX_RENAMES_PER_WINDOW) {
        const oldestInWindow = Math.min(...history);
        const remainingMs = RATE_LIMIT_WINDOW - (now - oldestInWindow);
        const resetIn = Math.ceil(remainingMs / 1000);
        const mins = Math.floor(resetIn / 60);
        const secs = resetIn % 60;
        const timeStr = mins > 0 ? `${mins}m, ${secs}s` : `${secs}s`;

        console.warn(`[safeRename] Skipped rename for ${channel.id} → "${newName}" (rate-limited, resets in ~${timeStr})`);

        channel.send({
            content: `> ⏳ **Channel being renamed too quickly, Timeout: ${timeStr} — Skipping**`
        }).catch(() => null);

        return { success: false, timeoutStr: timeStr };
    }

    // Record this attempt before the call (optimistic accounting)
    history.push(now);
    renameHistory.set(channelId, history);

    // Fire-and-forget: renames 1 & 2 succeed immediately (no 429 expected)
    channel.setName(newName).catch(e => {
        // On failure, remove the timestamp so the next call can retry
        const cur = renameHistory.get(channelId) || [];
        renameHistory.set(channelId, cur.filter(t => t !== now));
        console.error(`[safeRename] Error renaming ${channelId} → "${newName}":`, e.message ?? e);
    });

    return { success: true };
}

module.exports = { safeRename };
