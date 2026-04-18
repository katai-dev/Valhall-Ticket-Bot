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
const { safeRename } = require('../../utils/safeRename');

const ALLOWED_ROLES = config.staffRoles || [];

module.exports = {
    customId: 'ticket_close',
    type: 'button',
    async execute(client, interaction) {
        // ── Permission check ───────────────────────────────────────────────────
        const isStaff = interaction.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id));
        if (!isStaff) {
            return interaction.reply({ content: '⛔ فقط أعضاء الفريق يمكنهم إغلاق التذاكر.', ephemeral: true });
        }

        // ── Status check ───────────────────────────────────────────────────────
        const ticketData = await Ticket.findOne({ channelId: interaction.channel.id, status: 'open' });
        if (!ticketData) {
            return interaction.reply({ content: '❌ هذه التذكرة مغلقة بالفعل.', ephemeral: true });
        }

        const confirmRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('confirm_close').setLabel('Close').setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('cancel_close').setLabel('Cancel').setStyle(ButtonStyle.Secondary)
        );

        await interaction.reply({
            content: 'Are you sure you would like to close this ticket?',
            components: [confirmRow]
        });
    }
};
