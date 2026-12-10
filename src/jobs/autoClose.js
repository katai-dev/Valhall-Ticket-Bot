const { ContainerBuilder, ButtonStyle, MessageFlags, ActionRowBuilder, ButtonBuilder } = require('discord.js');
const Ticket = require('../database/models/Ticket');
const { sendLog } = require('../utils/ticketLogger');
const { safeRename } = require('../utils/safeRename');
const Job = require('../structures/Job');

module.exports = new Job({
    name: 'AutoCloseTickets',
    interval: 60 * 60 * 1000, // Check every hour
    runOnStartup: true,
    run: async (client) => {
        const GuildSettings = client.db.model('GuildSettings');

        let openTickets;
        try {
            openTickets = await Ticket.find({ status: 'open' });
        } catch (e) {
            client.logger.error('[AutoClose] DB error: ' + e.message);
            return;
        }

        // Group tickets by guildId so we only fetch settings once per guild
        const ticketsByGuild = new Map();
        for (const ticket of openTickets) {
            const guild = client.guilds.cache.find(g => g.channels.cache.has(ticket.channelId));
            if (!guild) continue;
            if (!ticketsByGuild.has(guild.id)) ticketsByGuild.set(guild.id, { guild, tickets: [] });
            ticketsByGuild.get(guild.id).tickets.push(ticket);
        }

        for (const [guildId, { guild, tickets }] of ticketsByGuild) {
            // Fetch this guild's ticket settings from DB
            const guildSettings = await GuildSettings.getOrCreate(guildId).catch(() => null);
            const config = guildSettings?.modules?.get('tickets') ?? {};
            const autoCloseHours = config.autoCloseHours ?? 48;
            const cutoff = Date.now() - autoCloseHours * 60 * 60 * 1000;

            for (const ticket of tickets) {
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

                    // Move to Closed Category
                    if (config.categories?.closed && config.categories.closed !== 'CATEGORY_ID_HERE') {
                        await channel.edit({
                            parent: config.categories.closed,
                            lockPermissions: false
                        }).catch(() => null);
                    }

                    // Rename Channel
                    const numPart = channel.name.replace(/^(claimed-by-[^0-9]*|ticket-)/, '');
                    safeRename(channel, `closed-${numPart}`);

                    await Ticket.updateOne(
                        { channelId: channel.id },
                        { status: 'closed', closedAt: new Date() }
                    );

                    await sendLog(client, guild, 'CLOSE', {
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

                    client.logger.info(`[AutoClose] Archived ticket #${ticket.ticketNumber} (${channel.name})`);

                } catch (e) {
                    client.logger.error(`[AutoClose] Error on ticket ${ticket.channelId}: ${e.message}`);
                }
            }
        }
    }
});
