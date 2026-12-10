const SlashCommand = require('../../../structures/SlashCommand');
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const Ticket = require('../../../database/models/Ticket');
const { executeOpen } = require('../../../utils/openTicketLogic');


module.exports = new SlashCommand({
    data: new SlashCommandBuilder()
        .setName('open')
        .setDescription('Reopen a closed ticket')
});

module.exports.run = async (client, interaction) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = interaction?.guildId ? await GuildSettings.getOrCreate(interaction.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

        try {
            const isStaff = interaction.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id))
                || interaction.member.permissions.has(PermissionFlagsBits.Administrator);
            if (!isStaff) return interaction.reply({ content: '⛔ Only staff members can reopen tickets.', ephemeral: true });

            const ticketData = await Ticket.findOne({ channelId: interaction.channel.id });
            if (!ticketData) return interaction.reply({ content: '❌ No ticket data found for this channel.', ephemeral: true });
            if (ticketData.status === 'open') return interaction.reply({ content: '⚠️ This ticket is already open.', ephemeral: true });

            await interaction.deferReply({ ephemeral: true });

            const result = await executeOpen(interaction.client, interaction.guild, interaction.channel, interaction.user);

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
            console.error('/open error:', error);
            const method = interaction.deferred || interaction.replied ? 'editReply' : 'reply';
            await interaction[method]({ content: '❌ An internal error occurred.', ephemeral: true }).catch(() => null);
        }
    }

