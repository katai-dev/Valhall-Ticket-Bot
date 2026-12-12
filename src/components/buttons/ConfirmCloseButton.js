const Button = require('../../structures/Button');
const { PermissionFlagsBits, ContainerBuilder, MessageFlags, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const Ticket = require('../../database/models/Ticket');

const { sendLog } = require('../../utils/ticketLogger');
const { safeRename } = require('../../utils/safeRename');

module.exports = new Button({
    customId: 'confirm_close'
});

module.exports.run = async (client, interaction) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = interaction?.guildId ? await GuildSettings.getOrCreate(interaction.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

        try {
            const ALLOWED_ROLES = config.staffRoles || [];
            const isStaff = interaction.member.roles.cache.some(role => ALLOWED_ROLES.includes(role.id))
                || interaction.member.permissions.has(PermissionFlagsBits.Administrator);

            if (!isStaff) {
                return interaction.reply({ content: '⛔ Only staff members can close tickets.', ephemeral: true });
            }

            const ticketData = await Ticket.findOne({ channelId: interaction.channel.id, status: 'open' });
            if (!ticketData) {
                return interaction.reply({ content: '❌ Ticket not found or already closed.', ephemeral: true });
            }

            // Anti-Spam Lock
            client.closeLocks = client.closeLocks || new Set();
            if (client.closeLocks.has(interaction.channel.id)) {
                return interaction.reply({ content: '⏳ This ticket is already being closed...', ephemeral: true });
            }
            client.closeLocks.add(interaction.channel.id);

            const targetChannel = interaction.channel;
            const targetGuild = interaction.guild;
            const closedBy = interaction.user;

            await interaction.message.delete().catch(() => null);

            const { executeClose } = require('../../utils/closeTicketLogic');
            await executeClose(client, ticketData, targetChannel, targetGuild, closedBy);

        } catch (error) {
            console.error('ConfirmClose error:', error);
            client.closeLocks?.delete(interaction.channel.id);
        }
    }

