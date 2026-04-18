const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ContainerBuilder,
    MessageFlags,
    ButtonStyle,
    ActionRowBuilder,
    ButtonBuilder
} = require('discord.js');
const Ticket = require('../models/Ticket');
const config = require('../config');
const { sendLog } = require('../utils/ticketLogger');
const { safeRename } = require('../utils/safeRename');

const ALLOWED_ROLES = config.staffRoles || [];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('close')
        .setDescription('Close (archive) the current ticket')
        .addStringOption(opt =>
            opt.setName('reason')
                .setDescription('Reason for closing (optional)')
                .setRequired(false)
                .setMaxLength(300)
        ),
    async execute(interaction) {
        const isStaff = interaction.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id))
        if (!isStaff) return interaction.reply({ content: '⛔ فقط الفريق يمكنهم إغلاق التذاكر.', ephemeral: true });

        const ticketData = await Ticket.findOne({ channelId: interaction.channel.id, status: 'open' });
        if (!ticketData) return interaction.reply({ content: '❌ هذه التذكرة مغلقة بالفعل أو غير مسجلة.', ephemeral: true });

        const { executeClose } = require('../utils/closeTicketLogic');
        const reason = interaction.options.getString('reason') || 'لا يوجد سبب محدد';

        await interaction.deferReply({ ephemeral: true });

        // Anti-Spam Lock
        interaction.client.closeLocks = interaction.client.closeLocks || new Set();
        if (interaction.client.closeLocks.has(interaction.channel.id)) {
            return interaction.deleteReply().catch(() => null);
        }
        interaction.client.closeLocks.add(interaction.channel.id);

        await executeClose(interaction.client, ticketData, interaction.channel, interaction.guild, interaction.user, reason);
        await interaction.deleteReply().catch(() => null);
    }
};
