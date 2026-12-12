const SlashCommand = require('../../../structures/SlashCommand');
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const Ticket = require('../../../database/models/Ticket');


module.exports = new SlashCommand({
    data: new SlashCommandBuilder()
        .setName('rename')
        .setDescription('Rename the current ticket channel')
        .addStringOption(opt =>
            opt.setName('name').setDescription('New channel name (letters, numbers, hyphens)').setRequired(true).setMaxLength(90)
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
            || interaction.member.permissions.has(PermissionFlagsBits.Administrator);
        if (!isStaff) return interaction.reply({ content: '⛔ Only staff members can use this command.', ephemeral: true });

        const ticket = await Ticket.findOne({ channelId: interaction.channel.id });
        if (!ticket) return interaction.reply({ content: '❌ This command only works inside ticket channels.', ephemeral: true });

        const rawName = interaction.options.getString('name');
        const safeName = rawName.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 90);

        const oldName = interaction.channel.name;
        
        const { safeRename } = require('../../../utils/safeRename');
        const result = await safeRename(interaction.channel, safeName);
        
        if (result && !result.success) {
            return interaction.reply({ content: `⏳ The channel cannot be renamed right now due to Discord rate limits. Please try again after: **${result.timeoutStr}**`, ephemeral: true });
        }

        await interaction.reply({ content: `✏️ Channel renamed from \`${oldName}\` to \`${safeName}\`.` });
    }

