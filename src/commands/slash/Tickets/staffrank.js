const SlashCommand = require('../../../structures/SlashCommand');
const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require("discord.js");
const pointsManager = require('../../../database/Functions/PointsManager');

module.exports = new SlashCommand({
    data: new SlashCommandBuilder()
        .setName("staffrank")
        .setDescription("Displays the Top 10 staff rank based on points.")
});

module.exports.run = async (client, interaction) => {
        try {
            const allUsers = await pointsManager.getTop();
            const topUsers = allUsers.slice(0, 10);
            const medals = ["🥇", "🥈", "🥉"];
            const LTR = "\u200E";
            const description = topUsers
                .map((user, index) => {
                    const position = medals[index] || `\`${index + 1}\``;
                    return `${LTR}${position} ${LTR}<@${user.userId}> — ${LTR}**${user.points.toLocaleString()}** pts`;
                })
                .join("\n");

            const container = new ContainerBuilder()
                .setAccentColor(0x2b2d31)
                .addTextDisplayComponents(text => text.setContent(
                    `### 🏆 Staff Leaderboard\n` +
                    `> Top performers from the staff team\n\n` +
                    (description || "No data available.")
                ));

            await interaction.reply({ 
                components: [container],
                flags: MessageFlags.IsComponentsV2,
                allowedMentions: { parse: [] }
            });
        } catch (error) {
            console.error(error);
        }
};
