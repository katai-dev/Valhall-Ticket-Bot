const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require("discord.js");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("ping_slash")
        .setDescription("Replies with Pong! (Slash)"),

    execute: async (interaction) => {
        try {
            const reply = await interaction.reply({
                content: "Calculating latency...",
                ephemeral: true,
                fetchReply: true,
                flags: MessageFlags.IsComponentsV2
            });

            const latency = reply.createdTimestamp - interaction.createdTimestamp;
            const apiLatency = interaction.client.ws.ping >= 0 ? `${Math.round(interaction.client.ws.ping)}ms` : "N/A";

            const container = new ContainerBuilder()
                .setAccentColor(0xB7B7B7)
                .addTextDisplayComponents(text => text.setContent(
                    `### 🏓 Pong!\n` +
                    `**📶 Message Latency:** \`${latency}ms\`\n` +
                    `**🌐 API Latency:** \`${apiLatency}\``
                ));

            return interaction.editReply({ 
                content: null,
                components: [container],
                flags: MessageFlags.IsComponentsV2
            });
        } catch (error) {
            console.error(error);
        }
    },
};
