const { PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const Ticket = require('../../models/Ticket');
const config = require('../../config.json');
const { sendLog } = require('../../utils/ticketLogger');

module.exports = {
    customId: 'ticket_close',
    type: 'button',
    async execute(client, interaction) {
        const ticketData = await Ticket.findOne({ channelId: interaction.channel.id, status: 'open' });
        if (!ticketData) {
            return interaction.reply({ content: '❌ هذه القناة غير مسجلة كتذكرة مفتوحة في قاعدة البيانات.', ephemeral: true });
        }

        // Staff-only restriction
        const ALLOWED_ROLES = config.staffRoles || [];
        const isStaff = interaction.member.roles.cache.some(role => ALLOWED_ROLES.includes(role.id))
            || interaction.member.permissions.has(PermissionFlagsBits.Administrator);

        if (!isStaff) {
            return interaction.reply({ content: '⛔ فقط أعضاء الفريق يمكنهم إغلاق التذاكر.', ephemeral: true });
        }

        await interaction.reply({ content: '🔒 سيتم أرشفة التذكرة بعد 5 ثواني...' });

        setTimeout(async () => {
            try {
                // Archive: reset user permissions to null (neutral inheritance)
                await interaction.channel.permissionOverwrites.edit(ticketData.userId, {
                    ViewChannel: null,
                    SendMessages: null,
                    ReadMessageHistory: null
                }).catch(() => null);

                // Rename channel to show it's archived
                await interaction.channel.setName(
                    `closed-${interaction.channel.name.replace(/^(claimed-by-|ticket-)/, '')}`
                ).catch(() => null);

                // Update DB status
                await Ticket.updateOne(
                    { channelId: interaction.channel.id },
                    { status: 'closed', closedAt: new Date() }
                );

                // Log: CLOSE
                await sendLog(interaction.guild, 'CLOSE', {
                    ticketNumber: ticketData.ticketNumber,
                    user: interaction.user,
                    channel: interaction.channel,
                    category: ticketData.category
                });

                // Send admin control panel with 3 action buttons
                const adminRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('ticket_open')
                        .setLabel('🟢 فتح التذكرة')
                        .setStyle(ButtonStyle.Success),
                    new ButtonBuilder()
                        .setCustomId('ticket_transcript')
                        .setLabel('📄 تحميل Transcript')
                        .setStyle(ButtonStyle.Primary),
                    new ButtonBuilder()
                        .setCustomId('ticket_delete')
                        .setLabel('🔴 حذف التذكرة')
                        .setStyle(ButtonStyle.Danger),
                );

                await interaction.channel.send({
                    content:
                        `🗄️ **تم أرشفة التذكرة** بواسطة ${interaction.user}\n` +
                        `> القناة محفوظة للمراجعة — اختر أحد الخيارات أدناه:`,
                    components: [adminRow]
                });

            } catch (e) {
                console.error('Error archiving ticket:', e);
            }
        }, 5000);
    }
};
