const Button = require('../../structures/Button');
const {
    PermissionFlagsBits,
    ContainerBuilder,
    MessageFlags,
    ButtonStyle,
    ActionRowBuilder,
    ButtonBuilder
} = require('discord.js');
const Ticket = require('../../database/models/Ticket');

const { sendLog } = require('../../utils/ticketLogger');
const { safeRename } = require('../../utils/safeRename');



module.exports = new Button({
    customId: 'ticket_close'
});

module.exports.run = async (client, interaction) => {
    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = interaction?.guildId ? await GuildSettings.getOrCreate(interaction.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

        // ── Permission check ───────────────────────────────────────────────────
        const isStaff = interaction.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id));
        if (!isStaff) {
            return interaction.reply({ content: '⛔ Only staff members can close tickets.', ephemeral: true });
        }

        // ── Status check ───────────────────────────────────────────────────────
        const ticketData = await Ticket.findOne({ channelId: interaction.channel.id, status: 'open' });
        if (!ticketData) {
            return interaction.reply({ content: '❌ This ticket is already closed.', ephemeral: true });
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

