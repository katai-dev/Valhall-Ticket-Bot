const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const Ticket = require('../models/Ticket');
const config = require('../config');

const ALLOWED_ROLES = config.staffRoles || [];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('rename')
        .setDescription('Rename the current ticket channel')
        .addStringOption(opt =>
            opt.setName('name').setDescription('New channel name (letters, numbers, hyphens)').setRequired(true).setMaxLength(90)
        ),
    async execute(interaction) {
        const isStaff = interaction.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id))
            || interaction.member.permissions.has(PermissionFlagsBits.Administrator);
        if (!isStaff) return interaction.reply({ content: '⛔ فقط الفريق يمكنهم استخدام هذا الأمر.', ephemeral: true });

        const ticket = await Ticket.findOne({ channelId: interaction.channel.id });
        if (!ticket) return interaction.reply({ content: '❌ هذا الأمر يعمل فقط داخل قنوات التذاكر.', ephemeral: true });

        const rawName = interaction.options.getString('name');
        const safeName = rawName.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff-]/g, '-').slice(0, 90);

        const oldName = interaction.channel.name;
        
        const { safeRename } = require('../utils/safeRename');
        const result = await safeRename(interaction.channel, safeName);
        
        if (result && !result.success) {
            return interaction.reply({ content: `⏳ لا يمكن إعادة تسمية القناة الآن لتقييد ديسكورد (Rate Limit)، يرجى المحاولة بعد: **${result.timeoutStr}**`, ephemeral: true });
        }

        await interaction.reply({ content: `✏️ تم إعادة تسمية القناة من \`${oldName}\` إلى \`${safeName}\`.` });
    }
};
