const { ContainerBuilder, MessageFlags, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const Ticket = require('../database/models/Ticket');
const { sendLog } = require('./ticketLogger');
const { safeRename } = require('./safeRename');

async function executeClose(client, ticketData, targetChannel, targetGuild, closedBy, reason = 'No reason provided') {
    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = targetGuild?.id ? await GuildSettings.getOrCreate(targetGuild.id) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    // ─────────────────────────────────────────────────────────────────

    try {
        // Remove user access
        targetChannel.permissionOverwrites.edit(ticketData.userId, {
            ViewChannel: null, SendMessages: null, ReadMessageHistory: null
        }).catch(e => console.error('[Close] perm edit error:', e));

        // Move to closed category
        if (config.categories?.closed && config.categories.closed !== 'CATEGORY_ID_HERE') {
            targetChannel.edit({
                parent: config.categories.closed,
                lockPermissions: false
            }).catch(e => console.error('[Close] category move error:', e));
        }

        safeRename(targetChannel, `closed-${ticketData.ticketNumber}`);

        await Ticket.updateOne(
            { channelId: targetChannel.id },
            { status: 'closed', closedAt: new Date() }
        ).catch(e => console.error('[Close] DB update error:', e));

        sendLog(client, targetGuild, 'CLOSE', {
            ticketNumber: ticketData.ticketNumber,
            user: closedBy,
            channel: targetChannel,
            category: ticketData.category
        }).catch(e => console.error('[Close] sendLog error:', e));

        // DM the ticket owner
        try {
            const ticketOwner = await client.users.fetch(ticketData.userId);
            if (ticketOwner) {
                const dmCard = new ContainerBuilder()
                    .setAccentColor(0x2b2d31)
                    .addTextDisplayComponents((td) =>
                        td.setContent(
                            `Your ticket has been closed by our support team.\n` +
                            `If you need to contact us again, please visit our server and open a new ticket.\n <#1382776244130676868>`
                        )
                    );
                await ticketOwner.send({
                    components: [dmCard],
                    flags: MessageFlags.IsComponentsV2
                }).catch(() => null);
            }
        } catch (err) {
            console.error('[Close] Cannot DM user:', err);
        }

        // Send archived panel
        const archivedCard = new ContainerBuilder()
            .setAccentColor(0x2b2d31)
            .addTextDisplayComponents((td) =>
                td.setContent(
                    `Ticket Closed By : <@${closedBy.id}>\n` +
                    `\`\`\`Support team ticket controls\`\`\``
                )
            );

        const actionRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ticket_open').setEmoji('🔓').setLabel('Open').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ticket_transcript').setEmoji('📄').setLabel('Transcript').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ticket_delete').setEmoji('⛔').setLabel('Delete').setStyle(ButtonStyle.Secondary)
        );

        await targetChannel.send({
            components: [archivedCard, actionRow],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        }).catch(e => console.error('[Close] Failed to send admin panel:', e));

    } catch (e) {
        console.error('[CloseLogic] Error:', e);
    } finally {
        client.closeLocks?.delete(targetChannel.id);
    }
}

module.exports = { executeClose };
