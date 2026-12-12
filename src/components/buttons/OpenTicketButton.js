const Button = require('../../structures/Button');
const {
    PermissionFlagsBits,
    ContainerBuilder,
    MessageFlags,
    ButtonBuilder,
    ButtonStyle,
    ActionRowBuilder
} = require('discord.js');
const Ticket = require('../../database/models/Ticket');

const { sendLog } = require('../../utils/ticketLogger');
const { safeRename } = require('../../utils/safeRename');

module.exports = new Button({
    customId: 'ticket_open'
});

module.exports.run = async (client, interaction) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = interaction?.guildId ? await GuildSettings.getOrCreate(interaction.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

        try {
            // ── Permission check ───────────────────────────────────────────────
            const ALLOWED_ROLES = config.staffRoles || [];
            const isStaff = interaction.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id))
                || interaction.member.permissions.has(PermissionFlagsBits.Administrator);

            if (!isStaff) {
                return interaction.reply({ content: '⛔ Only staff members can reopen tickets.', ephemeral: true });
            }

            const ticketData = await Ticket.findOne({ channelId: interaction.channel.id });
            if (!ticketData) {
                return interaction.reply({ content: '❌ No ticket data found for this channel.', ephemeral: true });
            }
            if (ticketData.status === 'open') {
                return interaction.reply({ content: '⚠️ This ticket is already open.', ephemeral: true });
            }

            await interaction.deferReply({ ephemeral: true });

            // Delete the admin panel message
            await interaction.message.delete().catch(() => null);

            const { executeOpen } = require('../../utils/openTicketLogic');
            const result = await executeOpen(client, interaction.guild, interaction.channel, interaction.user);

            // ── Always complete the interaction ────────────────────────────────
            if (result.success) {
                const renameResult = result.renameResult;
                if (renameResult && !renameResult.success) {
                    await interaction.editReply({ content: `✅ Ticket reopened successfully.\n⚠️ **Note:** The channel could not be renamed due to Discord rate limits. Please try again after **${renameResult.timeoutStr}**.` }).catch(() => null);
                } else {
                    await interaction.editReply({ content: '✅ Ticket reopened successfully.' }).catch(() => null);
                }
            } else {
                await interaction.editReply({ content: '❌ An error occurred while reopening the ticket.' }).catch(() => null);
            }

        } catch (error) {
            console.error('OpenTicketButton error:', error);
            const method = interaction.deferred || interaction.replied ? 'editReply' : 'reply';
            await interaction[method]({ content: '❌ An error occurred while reopening the ticket.', ephemeral: true }).catch(() => null);
        }
    }

