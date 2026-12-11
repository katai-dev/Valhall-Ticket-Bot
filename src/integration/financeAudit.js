const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { EmbedBuilder } = require('discord.js');

const ACTION_LABELS = {
    payment_marked_paid: 'Payment marked as paid',
    keys_released: 'Product keys released'
};

async function appendLocalFinanceAudit(entry) {
    const dir = path.resolve(process.env.FINANCE_AUDIT_DIR || './logs');
    await fs.mkdir(dir, { recursive: true, mode: 0o700 });
    const file = path.join(dir, 'finance-audit.jsonl');
    await fs.appendFile(file, `${JSON.stringify(entry)}\n`, { encoding: 'utf8', mode: 0o600 });
    await fs.chmod(file, 0o600);
}

async function postFinanceAuditToDiscord(client, entry) {
    const channelId = process.env.FINANCE_LOG_CHANNEL_ID;
    if (!/^\d{16,22}$/.test(channelId || '')) throw new Error('Finance log channel is not configured.');
    const channel = client.channels.cache.get(channelId) || await client.channels.fetch(channelId).catch(() => null);
    if (!channel?.isTextBased?.() || typeof channel.send !== 'function') throw new Error('Finance log channel is unavailable or cannot receive messages.');

    const embed = new EmbedBuilder()
        .setColor(entry.action === 'payment_marked_paid' ? 0x2ecc71 : 0x5865f2)
        .setTitle('Finance audit')
        .addFields(
            { name: 'Action', value: ACTION_LABELS[entry.action] || entry.action, inline: true },
            { name: 'Order', value: entry.orderNo, inline: true },
            { name: 'Source', value: entry.source, inline: true },
            { name: 'Actor', value: entry.actor.slice(0, 100), inline: true },
            { name: 'Audit ID', value: entry.eventId, inline: false }
        )
        .setTimestamp(new Date(entry.timestamp));
    await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
}

async function logFinanceAction(client, input) {
    const entry = {
        eventId: input.eventId || crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        source: input.source,
        action: input.action,
        orderNo: input.orderNo,
        actor: input.actor
    };
    await appendLocalFinanceAudit(entry);
    await postFinanceAuditToDiscord(client, entry);
    client.logger?.info?.({ eventId: entry.eventId, action: entry.action, orderNo: entry.orderNo, source: entry.source }, 'finance audit logged');
    return entry;
}

module.exports = { logFinanceAction, appendLocalFinanceAudit };
