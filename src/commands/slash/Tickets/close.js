const SlashCommand = require('../../../structures/SlashCommand');
const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ContainerBuilder,
    MessageFlags,
    ButtonStyle,
    ActionRowBuilder,
    ButtonBuilder
} = require('discord.js');
const Ticket = require('../../../database/models/Ticket');
const { sendLog } = require('../../../utils/ticketLogger');
const { safeRename } = require('../../../utils/safeRename');


module.exports = new SlashCommand({
    data: new SlashCommandBuilder()
        .setName('close')
        .setDescription('Close the current ticket')
        .addStringOption(opt =>
            opt.setName('reason')
                .setDescription('Reason for closing (optional)')
                .setRequired(false)
                .setMaxLength(300)
        )
});

module.exports.run = async (client, interaction) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = interaction?.guildId ? await GuildSettings.getOrCreate(interaction.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

        const isStaff = interaction.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id))
        if (!isStaff) return interaction.reply({ content: '⛔ Only staff members can close tickets.', ephemeral: true });

        const ticketData = await Ticket.findOne({ channelId: interaction.channel.id, status: 'open' });
        if (!ticketData) return interaction.reply({ content: '❌ This ticket is already closed.', ephemeral: true });

        const { executeClose } = require('../../../utils/closeTicketLogic');
        const reason = interaction.options.getString('reason') || 'No reason provided';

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

