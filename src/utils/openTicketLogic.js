const { ContainerBuilder, MessageFlags } = require('discord.js');
const Ticket       = require('../database/models/Ticket');
const { sendLog }  = require('./ticketLogger');
const { safeRename } = require('./safeRename');

/**
 * Common logic for reopening a ticket.
 * @param {import('discord.js').Client} client
 * @param {import('discord.js').Guild} guild
 * @param {import('discord.js').GuildTextBasedChannel} channel
 * @param {import('discord.js').User} user  Initiator
 */
async function executeOpen(client, guild, channel, user) {
    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = guild?.id ? await GuildSettings.getOrCreate(guild.id) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    // ─────────────────────────────────────────────────────────────────

    try {
        const ticketData = await Ticket.findOne({ channelId: channel.id });
        if (!ticketData) throw new Error('Ticket data not found.');

        // 1. Restore user permissions
        await channel.permissionOverwrites.edit(ticketData.userId, {
            ViewChannel: true, SendMessages: true, ReadMessageHistory: true
        }).catch(e => console.error('[OpenLogic] permission error:', e));

        // 2. Move to original category
        const originalCategoryId = config.categories?.[ticketData.category];
        if (originalCategoryId && originalCategoryId !== 'CATEGORY_ID_HERE') {
            await channel.edit({
                parent: originalCategoryId,
                lockPermissions: false
            }).catch(e => console.error('[OpenLogic] category move error:', e));
        }

        // 3. Rename with rate limit check
        const renameResult = await safeRename(channel, `ticket-${ticketData.ticketNumber}`);

        // 4. Update Database
        await Ticket.updateOne({ channelId: channel.id }, { status: 'open', closedAt: null });

        // 5. Cleanup: delete close panel messages and re-enable Claim button
        try {
            const messages = await channel.messages.fetch({ limit: 50 }).catch(() => null);
            if (messages) {
                const closePanels = messages.filter(m =>
                    m.components.some(row =>
                        row.components.some(c => ['ticket_open', 'ticket_transcript', 'ticket_delete'].includes(c.customId ?? c.custom_id))
                    )
                );
                for (const panel of closePanels.values()) {
                    await panel.delete().catch(() => null);
                }

                const welcomeMsg = messages.find(m =>
                    m.components.some(row =>
                        row.components.some(c => (c.customId ?? c.custom_id) === 'staffButton')
                    )
                );
                if (welcomeMsg) {
                    const components = JSON.parse(JSON.stringify(welcomeMsg.components));
                    let changed = false;
                    for (const row of components) {
                        for (const item of (row.components || [])) {
                            if (item.accessory && (item.accessory.custom_id === 'staffButton' || item.accessory.customId === 'staffButton')) {
                                if (item.accessory.disabled) { item.accessory.disabled = false; changed = true; }
                            } else if (item.custom_id === 'staffButton' || item.customId === 'staffButton') {
                                if (item.disabled) { item.disabled = false; changed = true; }
                            }
                        }
                    }
                    if (changed) {
                        const editPayload = { components };
                        if (welcomeMsg.flags.has(MessageFlags.IsComponentsV2)) editPayload.flags = MessageFlags.IsComponentsV2;
                        await welcomeMsg.edit(editPayload).catch(() => null);
                    }
                }
            }
        } catch (err) {
            console.error('[OpenLogic] cleanup/re-enable error:', err);
        }

        // 6. Log
        sendLog(client, guild, 'OPEN', {
            ticketNumber: ticketData.ticketNumber,
            user,
            channel,
            category: ticketData.category
        }).catch(e => console.error('[OpenLogic] sendLog error:', e));

        // 7. Send Reopened Card
        const reopenedCard = new ContainerBuilder()
            .setAccentColor(0x2b2d31)
            .addTextDisplayComponents((td) =>
                td.setContent(`### 🔓 Ticket Reopened\n> **By:** ${user}`)
            );

        await channel.send({
            components: [reopenedCard],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        }).catch(() => null);

        return { success: true, renameResult };

    } catch (error) {
        console.error('[OpenLogic] Error:', error);
        return { success: false, error };
    }
}

module.exports = { executeOpen };
