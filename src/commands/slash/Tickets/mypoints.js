const SlashCommand = require('../../../structures/SlashCommand');
const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require("discord.js");
const PointsManager = require('../../../database/Functions/PointsManager');

module.exports = new SlashCommand({
    data: new SlashCommandBuilder()
        .setName("mypoints")
        .setDescription("Shows your current points.")
        .addUserOption(option => 
            option.setName("user")
            .setDescription("The user to check points for (default is you)")
            .setRequired(false))
});

module.exports.run = async (client, interaction) => {
        try {
            const targetUser = interaction.options.getUser("user") || interaction.user;
            const points = await PointsManager.getPoints(targetUser.id);

            const container = new ContainerBuilder()
                .setAccentColor(0x2ecc71)
                .addTextDisplayComponents(text => text.setContent(
                    `### 🎫 Staff Ticket Points\n` +
                    `**Staff:** ${targetUser} \n\n` +
                    `**✅ Tickets Resolved:** \`${points.toLocaleString()}\`\n\n` +
                    `> Thank you for your dedication and hard work! 💙`
                ));

            await interaction.reply({ 
                components: [container],
                flags: MessageFlags.IsComponentsV2 
            });
        } catch (error) {
            console.error("❌ Error in mypoints command:", error);
            
            const errorContainer = new ContainerBuilder()
                .setAccentColor(0xe74c3c)
                .addTextDisplayComponents(text => text.setContent(`⚠️ An error occurred while fetching points!`));

            await interaction.reply({
                components: [errorContainer],
                flags: MessageFlags.IsComponentsV2,
                ephemeral: true,
            }).catch(()=>null);
        }
};
