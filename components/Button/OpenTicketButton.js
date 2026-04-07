const { PermissionFlagsBits } = require('discord.js');
const Ticket = require('../../models/Ticket');
const config = require('../../config.json');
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

            // Restore the ticket owner's permissions
            await interaction.channel.permissionOverwrites.edit(ticketData.userId, {
                ViewChannel: true,
                SendMessages: true,
                ReadMessageHistory: true
            }).catch(() => null);

            // Rename: remove the closed- prefix and restore to ticket-N format
            const cleanName = interaction.channel.name.replace(/^closed-/, 'ticket-');
            await interaction.channel.setName(cleanName).catch(() => null);

            // Update DB
            await Ticket.updateOne(
                { channelId: interaction.channel.id },
                { status: 'open', closedAt: null }
            );

            // Log: OPEN (reopen)
            await sendLog(interaction.guild, 'OPEN', {
                ticketNumber: ticketData.ticketNumber,
                user: interaction.user,
                channel: interaction.channel,
                category: ticketData.category
            });

            await interaction.channel.send(`🟢 **تم إعادة فتح التذكرة** بواسطة ${interaction.user}`);
            await interaction.editReply({ content: '✅ تمت إعادة فتح التذكرة بنجاح.' });

        } catch (error) {
            console.error('OpenTicketButton error:', error);
            const method = interaction.deferred ? 'editReply' : 'reply';
            await interaction[method]({ content: '❌ حدث خطأ أثناء إعادة فتح التذكرة.', ephemeral: true }).catch(() => null);
        }
    }
};
