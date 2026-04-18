const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const Ticket = require('../models/Ticket');
const config = require('../config');

const ALLOWED_ROLES = config.staffRoles || [];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('removeuser')
        .setDescription('Remove a user from the current ticket channel')
        .addUserOption(opt =>
            opt.setName('user').setDescription('User to remove').setRequired(true)
        ),
    async execute(interaction) {
        const isStaff = interaction.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id))
            || interaction.member.permissions.has(PermissionFlagsBits.Administrator);
        if (!isStaff) return interaction.reply({ content: '⛔ فقط الفريق يمكنهم استخدام هذا الأمر.', ephemeral: true });

        const ticket = await Ticket.findOne({ channelId: interaction.channel.id });
        if (!ticket) return interaction.reply({ content: '❌ هذا الأمر يعمل فقط داخل قنوات التذاكر.', ephemeral: true });

        const user = interaction.options.getUser('user');

        // Don't remove the original ticket owner
        if (user.id === ticket.userId) {
            return interaction.reply({ content: '⚠️ لا يمكن إزالة صاحب التذكرة.', ephemeral: true });
        }

        await interaction.channel.permissionOverwrites.edit(user.id, {
            ViewChannel: null,
            SendMessages: null,
            ReadMessageHistory: null
        }).catch(() => null);

        await interaction.reply({ content: `✅ تم إزالة ${user} من التذكرة.` });
    }
};
