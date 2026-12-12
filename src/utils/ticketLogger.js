const { ContainerBuilder, MessageFlags } = require('discord.js');

function formatTicketNumber(n) {
    return `#${String(n).padStart(4, '0')}`;
}

/**
 * Send a formatted log message to the guild's configured log channel.
 * @param {import('discord.js').Client} client
 * @param {import('discord.js').Guild} guild
 * @param {string} action 'OPEN' | 'CLOSE' | 'TRANSCRIPT' | 'DELETE'
 * @param {object} opts
 */
async function sendLog(client, guild, action, { ticketNumber, user, channel, category }) {
    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = guild?.id ? await GuildSettings.getOrCreate(guild.id) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    // ─────────────────────────────────────────────────────────────────

    if (!config.logChannel || config.logChannel === 'CHANNEL_ID_HERE') return;

    let logChannel = guild.channels.cache.get(config.logChannel);
    if (!logChannel) {
        logChannel = await guild.channels.fetch(config.logChannel).catch(() => null);
    }
    if (!logChannel) {
        console.error(`[Logger] Log channel ${config.logChannel} not found or bot lacks access.`);
        return;
    }

    const emoji =
        action === 'OPEN'       ? '🟢' :
        action === 'CLOSE'      ? '🔴' :
        action === 'TRANSCRIPT' ? '📋' :
        action === 'DELETE'     ? '🗑️' : '⚫';

    const accent =
        action === 'OPEN'       ? 0x2ecc71 :
        action === 'CLOSE'      ? 0xe74c3c :
        action === 'TRANSCRIPT' ? 0x5865F2 :
        action === 'DELETE'     ? 0xe74c3c : 0x2b2d31;

    try {
        const logCard = new ContainerBuilder()
            .setAccentColor(accent)
            .addTextDisplayComponents((td) =>
                td.setContent(
                    `### ${emoji} Ticket Log\n` +
                    `> **Ticket:** ${ticketNumber ? formatTicketNumber(ticketNumber) : 'N/A'}\n` +
                    `> **Category:** \`${category || 'N/A'}\`\n` +
                    `> **Action:** \`${action}\`\n` +
                    `> **By:** ${user}\n` +
                    (channel ? `> **Channel:** ${channel}\n` : '') +
                    `> **Time:** <t:${Math.floor(Date.now() / 1000)}:f>`
                )
            );

        await logChannel.send({
            components: [logCard],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        });
    } catch (e) {
        console.error('[Logger] Log send error:', e.message ?? e);
    }
}

module.exports = { formatTicketNumber, sendLog };
