const {
    PermissionFlagsBits,
    ContainerBuilder,
    MessageFlags,
    ButtonStyle,
    ActionRowBuilder,
    ButtonBuilder
} = require('discord.js');
const Ticket = require('../../models/Ticket');
const config = require('../../config');
const { sendLog } = require('../../utils/ticketLogger');

// ✅ Same ALLOWED_ROLES as ClaimTicketButton — only staff who can claim can close
const ALLOWED_ROLES = config.staffRoles || [];

module.exports = {
    customId: 'ticket_close',
    type: 'button',
    async execute(client, interaction) {
        // Check Staff Role
        const isStaff = interaction.member.roles.cache.some(role => ALLOWED_ROLES.includes(role.id))

        if (!isStaff) {
            return interaction.reply({ content: '⛔ فقط أعضاء الفريق يمكنهم إغلاق التذاكر.', ephemeral: true });
        }

        // Check Ticket Status
        const ticketData = await Ticket.findOne({ channelId: interaction.channel.id, status: 'open' });
        if (!ticketData) {
            return interaction.reply({ content: '❌ هذه التذكرة مغلقة بالفعل.', ephemeral: true });
        }

        // Anti-Spam
        interaction.client.closeLocks = interaction.client.closeLocks || new Set();
        if (interaction.client.closeLocks.has(interaction.channel.id)) {
            return interaction.reply({ content: '⏳ التذكرة قيد الإغلاق بالفعل، يرجى الانتظار...', ephemeral: true });
        }
        interaction.client.closeLocks.add(interaction.channel.id);

        // Extract variables
        const targetChannel = interaction.channel;
        const targetGuild   = interaction.guild;
        const closedByUser  = interaction.user;
        const savedTicket   = ticketData;

        // Closing Container
        const closingCard = new ContainerBuilder()
            .setAccentColor(0x2b2d31)
            .addTextDisplayComponents((td) =>
                td.setContent('### سيتم اغلاق التذكرة\nسيتم اغلاق التذكرة بعد **5 ثواني**...')
            );

        await interaction.reply({
            components: [closingCard],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        });

        setTimeout(async () => {
            // ResetTicket Perms
            targetChannel.permissionOverwrites.edit(savedTicket.userId, {
                ViewChannel: null,
                SendMessages: null,
                ReadMessageHistory: null
            }).catch(e => console.error('[Close] perm edit error:', e));

            // Rename Channel and Move Category
            const newName = `closed-${targetChannel.name.replace(/^(claimed-by-|ticket-)/, '')}`;
            try {
                if (config.categories.closed && config.categories.closed !== 'CATEGORY_ID_HERE') {
                    await targetChannel.edit({
                        name: newName,
                        parent: config.categories.closed
                    });
                } else {
                    await targetChannel.setName(newName);
                }
            } catch (e) {
                console.error('[Close] rename/move error:', e);
            }

            // DB Update
            await Ticket.updateOne(
                { channelId: targetChannel.id },
                { status: 'closed', closedAt: new Date() }
            ).catch(e => console.error('[Close] DB update error:', e));

            // Log: CLOSE
            await sendLog(targetGuild, 'CLOSE', {
                ticketNumber: savedTicket.ticketNumber,
                user: closedByUser,
                channel: targetChannel,
                category: savedTicket.category
            }).catch(e => console.error('[Close] sendLog error:', e));

            const closedCard = new ContainerBuilder()
                    .setAccentColor(0x2b2d31)
                    .addTextDisplayComponents((td) =>
                        td.setContent(
                            `Ticket Closed By: ${closedByUser}\n` +
                            `\`\`\`Support team ticket controls\`\`\``
                        )
                    );
                    
            const actionRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('ticket_open').setEmoji('🔓').setLabel('Open').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('ticket_transcript').setEmoji('📄').setLabel('Transcript').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('ticket_delete').setEmoji('⛔').setLabel('Delete').setStyle(ButtonStyle.Secondary)
            );
            // Send Admin-Panel
            try {  
                await targetChannel.send({
                    components: [closedCard, actionRow],
                    flags: MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] }
                }).then(async () => {
                await interaction.deleteReply().catch(() => null);
                });
                
            } catch (e) {
                console.error('[Close] Failed to send admin panel:', e);
            }

            // Release the lock
            interaction.client.closeLocks.delete(targetChannel.id);
        }, 5000);
    }
};
