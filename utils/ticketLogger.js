const config = require('../config.json');

function formatTicketNumber(n) {
    return `#${String(n).padStart(4, '0')}`;
}

async function sendLog(guild, action, { ticketNumber, user, channel, category }) {
    if (!config.logChannel || config.logChannel === 'CHANNEL_ID_HERE') return;
    const logChannel = guild.channels.cache.get(config.logChannel);
    if (!logChannel) return;

    const emoji = action === 'OPEN' ? '🟢' : action === 'CLOSE' ? '🔴' : '⚫';
    try {
        await logChannel.send({
            content:
                `${emoji} **Ticket Log**\n` +
                `> **Ticket:** ${ticketNumber ? formatTicketNumber(ticketNumber) : 'N/A'}\n` +
                `> **Category:** \`${category || 'N/A'}\`\n` +
                `> **Action:** \`${action}\`\n` +
                `> **By:** ${user}\n` +
                (channel ? `> **Channel:** ${channel}\n` : '') +
                `> **Time:** <t:${Math.floor(Date.now() / 1000)}:f>`
        });
    } catch (e) {
        console.error('Log send error:', e);
    }
}

module.exports = { formatTicketNumber, sendLog };
