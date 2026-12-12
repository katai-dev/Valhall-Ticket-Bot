const Event = require('../../structures/Event');
const Ticket = require('../../database/models/Ticket');

const { formatTicketNumber } = require('../../utils/ticketLogger');
const { ContainerBuilder, MessageFlags } = require('discord.js');

module.exports = new Event({
    name: 'channelDelete'
});

module.exports.run = async (client, channel) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = channel.guildId ? await GuildSettings.getOrCreate(channel.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

        try {
            if (!channel.isTextBased()) return;

            // This event runs when someone MANUALLY deletes a channel in Discord.
            // We use this to clean up the database so the user isn't stuck with a "ghost" ticket.

            const ticketData = await Ticket.findOne({ channelId: channel.id });
            if (!ticketData) return;

            // Keep ticket metadata so the Website can show a deleted ticket and
            // retries cannot accidentally create a duplicate for the order.
            await Ticket.updateOne({ channelId: channel.id }, { $set: { status: 'deleted', deletedAt: new Date(), closedAt: ticketData.closedAt || new Date() } });

            if (!config.logChannel || config.logChannel === 'CHANNEL_ID_HERE') return;

            const guild = channel.guild;
            if (!guild) return;

            const logChannel = guild.channels.cache.get(config.logChannel);
            if (!logChannel) return;

            try {
        const accent = 0x2b2d31; // Neutral color for manual deletions

        const executorString = ticketData.deletedBy ? `<@${ticketData.deletedBy}>` : 'Manual Discord Deletion (Admin)';

        const logCard = new ContainerBuilder()
            .setAccentColor(accent)
            .addTextDisplayComponents((td) =>
                td.setContent(
                    `⚫ **Ticket Log**\n` +
                    `> **Ticket:** ${ticketData.ticketNumber ? formatTicketNumber(ticketData.ticketNumber) : 'N/A'}\n` +
                    `> **Category:** \`${ticketData.category || 'N/A'}\`\n` +
                    `> **Action:** \`DELETE\`\n` +
                    `> **By:** ${executorString}\n` +
                    `> **Owner:** <@${ticketData.userId}>\n` +
                    `> **Time:** <t:${Math.floor(Date.now() / 1000)}:f>`
                )
            );

        await logChannel.send({
            components: [logCard],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        });
            } catch (e) {
                console.error('Log send error:', e);
            }
        } catch (error) {
            console.error('channelDelete handler error:', error);
        }
};
