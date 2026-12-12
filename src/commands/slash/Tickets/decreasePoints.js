const SlashCommand = require('../../../structures/SlashCommand');
const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags, PermissionFlagsBits } = require("discord.js");
const PointsManager = require('../../../database/Functions/PointsManager');
const GuildSettings = require('../../../database/models/GuildSettings');

module.exports = new SlashCommand({
    data: new SlashCommandBuilder()
        .setName("decreasepoints")
        .setDescription("Removes points from a staff member.")
        .addUserOption(option =>
            option.setName("user")
                .setDescription("The staff member to remove points from")
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName("amount")
                .setDescription("Amount of points to remove")
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
});

module.exports.run = async (client, interaction) => {
    try {
        // ── Ticket Settings from DB ───────────────────────────────────────
        const GuildSettings = client.db.model('GuildSettings');
        const _guildSettings = interaction?.guildId ? await GuildSettings.getOrCreate(interaction.guildId) : null;
        const config = _guildSettings?.modules?.get('tickets') ?? {};
        const managersIds = config.pointsManagers ?? [];
        // ─────────────────────────────────────────────────────────────────

        if (!managersIds.includes(interaction.user.id)) {
            return interaction.reply({ content: "⛔ You do not have permission to use this command.", ephemeral: true });
        }

        const targetUser = interaction.options.getUser("user");
        const userId = targetUser.id;
        let amount = interaction.options.getInteger("amount") || 1;

        const points = await PointsManager.removePoints(userId, amount, client, interaction.user.id, interaction.guildId);

        const container = new ContainerBuilder()
            .setAccentColor(0xe74c3c)
            .addTextDisplayComponents(text => text.setContent(
                `### ❌ Points Deducted from Staff\n` +
                `**${targetUser.tag}** / <@${targetUser.id}>\n\n` +
                `**🎟️ Previous Points:** \`${(points + amount).toLocaleString()}\`\n` +
                `**➖ Points Deducted:** \`${amount.toLocaleString()}\`\n` +
                `**🎫 Current Points:** \`${points.toLocaleString()}\``
            ));

        await interaction.reply({
            components: [container],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        });
    } catch (error) {
        console.error("❌ Error in decreasepoints command:", error);

        const errorContainer = new ContainerBuilder()
            .setAccentColor(0xe74c3c)
            .addTextDisplayComponents(text => text.setContent(`⚠️ An error occurred while deducting points!`));

        await interaction.reply({
            components: [errorContainer],
            flags: MessageFlags.IsComponentsV2,
            ephemeral: true,
        }).catch(() => null);
    }
};
