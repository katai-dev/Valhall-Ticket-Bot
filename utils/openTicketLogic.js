const { ContainerBuilder, MessageFlags } = require('discord.js');
const Ticket = require('../models/Ticket');
const config = require('../config');
const { sendLog } = require('./ticketLogger');
const { safeRename } = require('./safeRename');

/**
 * Common logic for reopening a ticket.
 * @param {import('discord.js').Client} client 
 * @param {import('discord.js').Guild} guild 
 * @param {import('discord.js').GuildTextBasedChannel} channel 
 * @param {import('discord.js').User} user Initiator
 */
async function executeOpen(client, guild, channel, user) {
    try {
        const ticketData = await Ticket.findOne({ channelId: channel.id });
        if (!ticketData) throw new Error('Ticket data not found.');

        // 1. Restore user permissions
        await channel.permissionOverwrites.edit(ticketData.userId, {
            ViewChannel: true,
            SendMessages: true,
            ReadMessageHistory: true
        }).catch(e => console.error('[OpenLogic] permission error:', e));

        // 2. Move to original category
        const originalCategoryId = config.categories[ticketData.category];
        if (originalCategoryId && originalCategoryId !== 'CATEGORY_ID_HERE') {
            await channel.edit({
                parent: originalCategoryId,
                lockPermissions: false
            }).catch(e => console.error('[OpenLogic] category move error:', e));
        }

        // 3. Rename with rate limit check
        const renameResult = await safeRename(channel, `ticket-${ticketData.ticketNumber}`);

        // 4. Update Database
        await Ticket.updateOne(
            { channelId: channel.id },
            { status: 'open', closedAt: null }
        );

        // 5. Cleanup: Find and delete "Close Panel" messages and Re-enable Claim button
        try {
            const messages = await channel.messages.fetch({ limit: 50 }).catch(() => null);
            if (messages) {
                // Find and delete any "Close Panel" messages (messages with the open/transcript/delete buttons)
                const closePanels = messages.filter(m =>
                    m.components.some(row =>
                        row.components.some(c => ['ticket_open', 'ticket_transcript', 'ticket_delete'].includes(c.customId ?? c.custom_id))
                    )
                );
                
                for (const panel of closePanels.values()) {
                    await panel.delete().catch(() => null);
                }

                // Find and re-enable the staff "Claim" button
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
                            // Check both V2 and V1 styles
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
        sendLog(guild, 'OPEN', {
            ticketNumber: ticketData.ticketNumber,
            user: user,
            channel: channel,
            category: ticketData.category
        }).catch(e => console.error('[OpenLogic] sendLog error:', e));

        // 7. Send Reopened Card
        const reopenedCard = new ContainerBuilder()
            .setAccentColor(0x2b2d31)
            .addTextDisplayComponents((td) =>
                td.setContent(`### 🔓 تم إعادة فتح التذكرة\n> **بواسطة:** ${user}`)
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
