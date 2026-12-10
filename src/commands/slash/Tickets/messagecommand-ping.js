const SlashCommand = require('../../../structures/SlashCommand');
const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require("discord.js");

module.exports = new SlashCommand({
    data: new SlashCommandBuilder()
        .setName("ping_message_original")
        .setDescription("Replies with Pong! (Original Message Command)")
});

module.exports.run = async (client, interaction) => {
        try {
            await interaction.deferReply({
                ephemeral: true,
                flags: MessageFlags.IsComponentsV2
            });

            const latency = Date.now() - interaction.createdTimestamp;
            const apiLatency = interaction.client.ws.ping >= 0 ? `${Math.round(interaction.client.ws.ping)}ms` : "N/A";

            const container = new ContainerBuilder()
                .setAccentColor(0xB7B7B7)
                .addTextDisplayComponents(text => text.setContent(
                    `### 🏓 Pong!\n` +
                    `**📶 Message Latency:** \`${latency}ms\`\n` +
                    `**🌐 API Latency:** \`${apiLatency}\``
                ));

            return interaction.editReply({ 
                components: [container],
                flags: MessageFlags.IsComponentsV2
            });
        } catch (error) {
            console.error(error);
        }
};
