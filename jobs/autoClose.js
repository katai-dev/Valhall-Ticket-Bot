const { ContainerBuilder, ButtonStyle, MessageFlags, ActionRowBuilder, ButtonBuilder } = require('discord.js');
const Ticket = require('../models/Ticket');
const config = require('../config');
const { sendLog } = require('../utils/ticketLogger');
const { safeRename } = require('../utils/safeRename');

/**
 * Auto-closes tickets that have had no activity for `config.autoCloseHours` hours.
 * Called on an interval from index.js after the bot is ready.
 */
async function runAutoClose(client) {
    const autoCloseHours = config.autoCloseHours ?? 48;
    const cutoff = Date.now() - autoCloseHours * 60 * 60 * 1000;

    let openTickets;
    try {
        openTickets = await Ticket.find({ status: 'open' });
    } catch (e) {
        console.error('[AutoClose] DB error:', e);
        return;
    }

    const guild = client.guilds.cache.get(config.guildId);
    if (!guild) return;

    for (const ticket of openTickets) {
        try {
            const channel = guild.channels.cache.get(ticket.channelId);
            if (!channel) continue;

            const messages = await channel.messages.fetch({ limit: 1 }).catch(() => null);
            if (!messages || messages.size === 0) continue;

            const lastMessage = messages.first();
            if (lastMessage.createdTimestamp >= cutoff) continue;

            // === Auto-archive ===
            await channel.permissionOverwrites.edit(ticket.userId, {
                ViewChannel: null, SendMessages: null, ReadMessageHistory: null
            }).catch(() => null);

            // Move to Closed Category (separate from rename to avoid name rate limit)
            if (config.categories.closed && config.categories.closed !== 'CATEGORY_ID_HERE') {
                await channel.edit({
                    parent: config.categories.closed,
                    lockPermissions: false
                }).catch(() => null);
            }

            // Rename Channel (skip if rate-limited)
            const numPart = channel.name.replace(/^(claimed-by-[^0-9]*|ticket-)/, '');
            const newName = `closed-${numPart}`;
            safeRename(channel, newName);

            await Ticket.updateOne(
                { channelId: channel.id },
                { status: 'closed', closedAt: new Date() }
            );

            await sendLog(guild, 'CLOSE', {
                ticketNumber: ticket.ticketNumber,
                user:         { toString: () => '🤖 Auto-Close' },
                channel,
                category:     ticket.category
            });

            const autoCloseCard = new ContainerBuilder()
                .setAccentColor(0x2b2d31)
                .addTextDisplayComponents((td) =>
                    td.setContent(
                        `Ticket Closed By: 🤖 Auto-Close\n` +
                        `\`\`\`Support team ticket controls\`\`\``
                    )
                );
                
            const actionRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('ticket_open').setEmoji('🔓').setLabel('Open').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('ticket_transcript').setEmoji('📄').setLabel('Transcript').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('ticket_delete').setEmoji('⛔').setLabel('Delete').setStyle(ButtonStyle.Secondary)
            );

            await channel.send({
                components: [autoCloseCard, actionRow],
                flags: MessageFlags.IsComponentsV2
            });

            console.log(`[AutoClose] Archived ticket #${ticket.ticketNumber} (${channel.name})`);

        } catch (e) {
            console.error(`[AutoClose] Error on ticket ${ticket.channelId}:`, e);
        }
    }
}

module.exports = { runAutoClose };
