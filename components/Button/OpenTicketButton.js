const {
    PermissionFlagsBits,
    ContainerBuilder,
    MessageFlags,
    ButtonBuilder,
    ButtonStyle,
    ActionRowBuilder
} = require('discord.js');
const Ticket = require('../../models/Ticket');
const config = require('../../config');
const { sendLog } = require('../../utils/ticketLogger');

module.exports = {
    customId: 'ticket_open',
    type: 'button',
    async execute(client, interaction) {
        try {
            // Staff-only
            const ALLOWED_ROLES = config.staffRoles || [];
            const isStaff = interaction.member.roles.cache.some(role => ALLOWED_ROLES.includes(role.id))
                || interaction.member.permissions.has(PermissionFlagsBits.Administrator);

            if (!isStaff) {
                return interaction.reply({ content: '⛔ فقط أعضاء الفريق يمكنهم إعادة فتح التذاكر.', ephemeral: true });
            }

            const ticketData = await Ticket.findOne({ channelId: interaction.channel.id });
            if (!ticketData) {
                return interaction.reply({ content: '❌ لم يتم العثور على بيانات هذه التذكرة.', ephemeral: true });
            }

            if (ticketData.status === 'open') {
                return interaction.reply({ content: '⚠️ هذه التذكرة مفتوحة بالفعل.', ephemeral: true });
            }

            await interaction.deferReply({ ephemeral: true });

            // ── Remove admin panel buttons from this message so they can't fire again
            await interaction.message.delete().catch(() => null);

            // Restore the ticket owner's permissions (unawaited to prevent rate limit blocking)
            interaction.channel.permissionOverwrites.edit(ticketData.userId, {
                ViewChannel: true,
                SendMessages: true,
                ReadMessageHistory: true
            }).catch(() => null);

            // Rename: remove the closed- prefix and restore to ticket-N format
            // If we moved it to closed category, try to bring it back
            const cleanName = interaction.channel.name.replace(/^closed-/, 'ticket-');
            const originalCategoryId = config.categories[ticketData.category];
            if (originalCategoryId && originalCategoryId !== 'CATEGORY_ID_HERE') {
                interaction.channel.edit({
                    name: cleanName,
                    parent: originalCategoryId
                }).catch(() => null);
            } else {
                interaction.channel.setName(cleanName).catch(() => null);
            }

            // Update DB: Clear assignee (claimedBy) and status
            await Ticket.updateOne(
                { channelId: interaction.channel.id },
                { status: 'open', closedAt: null }
            );

            // ── Re-enable the original Claim button (if found) ─────────────────────
            try {
                // Fetch the last 50 messages to find the welcome message with the staffButton
                const messages = await interaction.channel.messages.fetch({ limit: 50 });
                const welcomeMsg = messages.find(m =>
                    m.components.some(row =>
                        row.components.some(c => (c.customId ?? c.custom_id) === 'staffButton')
                    )
                );

                if (welcomeMsg) {
                    const components = JSON.parse(JSON.stringify(welcomeMsg.components));
                    let changed = false;

                    for (const row of components) {
                        // Handle V2 Containers (Type 17)
                        if (row.type === 17) {
                            for (const item of (row.components || [])) {
                                if (item.accessory && (item.accessory.custom_id === 'staffButton' || item.accessory.customId === 'staffButton')) {
                                    if (item.accessory.disabled) {
                                        item.accessory.disabled = false;
                                        changed = true;
                                    }
                                }
                            }
                        }
                        // Handle Standard ActionRows (Type 1)
                        if (row.type === 1) {
                            for (const btn of (row.components || [])) {
                                if ((btn.custom_id === 'staffButton' || btn.customId === 'staffButton')) {
                                    if (btn.disabled) {
                                        btn.disabled = false;
                                        changed = true;
                                    }
                                }
                            }
                        }
                    }

                    if (changed) {
                        const editPayload = { components: components };
                        // Preserve V2 flag if the message was IsComponentsV2
                        if (welcomeMsg.flags.has(MessageFlags.IsComponentsV2)) {
                            editPayload.flags = MessageFlags.IsComponentsV2;
                        }
                        await welcomeMsg.edit(editPayload).catch(() => null);
                    }
                }
            } catch (err) {
                console.error('[Re-enable Claim] Failed to find or edit welcome message:', err);
            }

            // Log: OPEN (reopen)
            await sendLog(interaction.guild, 'OPEN', {
                ticketNumber: ticketData.ticketNumber,
                user: interaction.user,
                channel: interaction.channel,
                category: ticketData.category
            });

            const reopenedCard = new ContainerBuilder()
                .setAccentColor(0x2b2d31)
                .addTextDisplayComponents((td) =>
                    td.setContent(`### 🔓 تم إعادة فتح التذكرة\n> **بواسطة:** ${interaction.user}`)
                );

            await interaction.channel.send({
                components: [reopenedCard],
                flags: MessageFlags.IsComponentsV2,
                allowedMentions: { parse: [] }
            });
            await interaction.editReply({ content: '✅ تمت إعادة فتح التذكرة بنجاح.' });

        } catch (error) {
            console.error('OpenTicketButton error:', error);
            const method = interaction.deferred ? 'editReply' : 'reply';
            await interaction[method]({ content: '❌ حدث خطأ أثناء إعادة فتح التذكرة.', ephemeral: true }).catch(() => null);
        }
    }
};
