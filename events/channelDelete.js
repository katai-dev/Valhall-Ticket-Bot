const Ticket = require('../models/Ticket');
const config = require('../config.json');
const { formatTicketNumber } = require('../utils/ticketLogger');

module.exports = {
    name: 'channelDelete',
    async execute(channel, client) {
        try {
            if (!channel.isTextBased()) return;

            // This event runs when someone MANUALLY deletes a channel in Discord.
            // We use this to clean up the database so the user isn't stuck with a "ghost" ticket.

            const ticketData = await Ticket.findOne({ channelId: channel.id });
            if (!ticketData) return;

            // Remove from database
            await Ticket.deleteOne({ channelId: channel.id });

            if (!config.logChannel || config.logChannel === 'CHANNEL_ID_HERE') return;

            const guild = channel.guild;
            if (!guild) return;

            const logChannel = guild.channels.cache.get(config.logChannel);
            if (!logChannel) return;

            await logChannel.send({
                content:
                    `⚫ **Ticket Log**\n` +
                    `> **Ticket:** ${ticketData.ticketNumber ? formatTicketNumber(ticketData.ticketNumber) : 'N/A'}\n` +
                    `> **Category:** \`${ticketData.category || 'N/A'}\`\n` +
                    `> **Action:** \`DELETE\`\n` +
                    `> **By:** Manual Discord Deletion (Admin)\n` +
                    `> **Owner:** <@${ticketData.userId}>\n` +
                    `> **Time:** <t:${Math.floor(Date.now() / 1000)}:f>`
            });

        } catch (error) {
            console.error('channelDelete handler error:', error);
        }
    },
};
