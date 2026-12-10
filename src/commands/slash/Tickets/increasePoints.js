const SlashCommand = require('../../../structures/SlashCommand');
const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags, PermissionFlagsBits } = require("discord.js");
const PointsManager = require('../../../database/Functions/PointsManager');
const GuildSettings = require('../../../database/models/GuildSettings');

module.exports = new SlashCommand({
    data: new SlashCommandBuilder()
        .setName("increasepoints")
        .setDescription("Adds points to a staff member.")
        .addUserOption(option =>
            option.setName("user")
                .setDescription("The staff member to add points to")
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName("amount")
                .setDescription("Amount of points to add")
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

        const newPoints = await PointsManager.addPoints(userId, amount, client, interaction.user.id, interaction.guildId);

        const container = new ContainerBuilder()
            .setAccentColor(0x2ecc71)
            .addTextDisplayComponents(text => text.setContent(
                `### ✅ Staff Points Updated Successfully\n` +
                `**${targetUser.tag}** / <@${targetUser.id}>\n\n` +
                `**🎟️ Previous Points:** \`${(newPoints - amount).toLocaleString()}\`\n` +
                `**➕ Points Added:** \`+${amount.toLocaleString()}\`\n` +
                `**🎫 Current Points:** \`${newPoints.toLocaleString()}\``
            ));

        await interaction.reply({
            components: [container],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        });
    } catch (error) {
        console.error("❌ Error in increasepoints command:", error);

        const errorContainer = new ContainerBuilder()
            .setAccentColor(0xe74c3c)
            .addTextDisplayComponents(text => text.setContent(`⚠️ An error occurred while updating points!`));

        await interaction.reply({
            components: [errorContainer],
            flags: MessageFlags.IsComponentsV2,
            ephemeral: true,
        }).catch(() => null);
    }
};
