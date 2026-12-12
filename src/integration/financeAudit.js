const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { EmbedBuilder } = require('discord.js');
const FinanceAuditEvent = require('../database/models/FinanceAuditEvent');

const ACTION_LABELS = {
    payment_marked_paid: 'Payment marked as paid',
    keys_released: 'Product keys released'
};
const EVENT_LOCK_MS = 5 * 60_000;

async function appendLocalFinanceAudit(entry) {
    const dir = path.resolve(process.env.FINANCE_AUDIT_DIR || './logs');
    await fs.mkdir(dir, { recursive: true, mode: 0o700 });
    const file = path.join(dir, 'finance-audit.jsonl');
    try {
        const existing = await fs.readFile(file, 'utf8');
        if (existing.split('\n').some((line) => {
            try { return JSON.parse(line).eventId === entry.eventId; } catch { return false; }
        })) return;
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }
    await fs.appendFile(file, `${JSON.stringify(entry)}\n`, { encoding: 'utf8', mode: 0o600 });
    await fs.chmod(file, 0o600);
}

async function getFinanceLogChannel(client) {
    const channelId = process.env.FINANCE_LOG_CHANNEL_ID;
    if (!/^\d{16,22}$/.test(channelId || '')) throw new Error('Finance log channel is not configured.');
    const channel = client.channels.cache.get(channelId) || await client.channels.fetch(channelId).catch(() => null);
    if (!channel?.isTextBased?.() || typeof channel.send !== 'function') throw new Error('Finance log channel is unavailable or cannot receive messages.');
    return channel;
}

async function findExistingFinanceMessage(client, eventId) {
    const channel = await getFinanceLogChannel(client);
    if (!channel.messages?.fetch) return null;
    const recent = await channel.messages.fetch({ limit: 100 });
    return recent.find((message) => message.author?.id === client.user?.id
        && message.embeds?.some((embed) => embed.fields?.some((field) => field.name === 'Audit ID' && field.value === eventId))) || null;
}

async function postFinanceAuditToDiscord(client, entry) {
    const channel = await getFinanceLogChannel(client);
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
    return channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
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
    let event;
    try {
        event = await FinanceAuditEvent.create({ eventId: entry.eventId, entry, status: 'processing', lockedAt: new Date() });
    } catch (error) {
        if (error?.code !== 11000) throw error;
        event = await FinanceAuditEvent.findOne({ eventId: entry.eventId }).lean();
        if (!event) throw error;
        if (event.status === 'complete') return event.entry;

        const staleBefore = new Date(Date.now() - EVENT_LOCK_MS);
        if (new Date(event.lockedAt).getTime() > staleBefore.getTime()) {
            // The first request may have posted the embed before it timed out.
            // Find it by audit ID before refusing a same-ID retry.
            const message = await findExistingFinanceMessage(client, entry.eventId);
            if (message) {
                await appendLocalFinanceAudit(event.entry);
                await FinanceAuditEvent.updateOne(
                    { eventId: entry.eventId, status: 'processing' },
                    { $set: { status: 'complete', discordMessageId: message.id } }
                );
                return event.entry;
            }
            throw new Error('Finance audit event is already being processed.');
        }

        const claimed = await FinanceAuditEvent.findOneAndUpdate(
            { eventId: entry.eventId, status: 'processing', lockedAt: event.lockedAt },
            { $set: { lockedAt: new Date(), entry } },
            { returnDocument: 'after' }
        );
        if (!claimed) throw new Error('Finance audit event is already being processed.');
        event = claimed.toObject();
    }

    await appendLocalFinanceAudit(entry);
    const message = await postFinanceAuditToDiscord(client, entry);
    const completed = await FinanceAuditEvent.updateOne(
        { eventId: entry.eventId, status: 'processing', lockedAt: event.lockedAt },
        { $set: { status: 'complete', discordMessageId: message.id } }
    );
    if (!completed.modifiedCount) throw new Error('Finance audit completion could not be recorded.');
    client.logger?.info?.({ eventId: entry.eventId, action: entry.action, orderNo: entry.orderNo, source: entry.source }, 'finance audit logged');
    return entry;
}

module.exports = { logFinanceAction, appendLocalFinanceAudit };
