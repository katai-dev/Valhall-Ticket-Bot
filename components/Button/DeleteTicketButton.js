const { PermissionFlagsBits } = require('discord.js');
const config = require('../../config.json');

module.exports = {
    customId: 'ticket_delete',
    type: 'button',
    async execute(client, interaction) {
        try {
            // Staff-only
            const ALLOWED_ROLES = config.staffRoles || [];
            const isStaff = interaction.member.roles.cache.some(role => ALLOWED_ROLES.includes(role.id))
                || interaction.member.permissions.has(PermissionFlagsBits.Administrator);

            if (!isStaff) {
                return interaction.reply({ content: '⛔ فقط أعضاء الفريق يمكنهم حذف التذاكر.', ephemeral: true });
            }

            // Warn once before deleting
            await interaction.reply({
                content: `🗑️ **جاري حذف القناة...**\n> سيتم حذف هذه القناة نهائياً بواسطة ${interaction.user}.\n> سيتم تنظيف قاعدة البيانات تلقائياً.`
            });

            // Wait 3 seconds so the message is visible, then delete the channel.
            // The channelDelete.js event will fire automatically and clean up MongoDB.
            setTimeout(async () => {
                await interaction.channel.delete(`Ticket deleted by ${interaction.user.tag}`).catch(console.error);
            }, 3000);

        } catch (error) {
            console.error('DeleteTicketButton error:', error);
            const method = interaction.deferred ? 'editReply' : 'reply';
            await interaction[method]({ content: '❌ حدث خطأ أثناء حذف التذكرة.', ephemeral: true }).catch(() => null);
        }
    }
};
