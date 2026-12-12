const MessageCommand = require('../../../structures/MessageCommand');
const { ContainerBuilder, MessageFlags, TextDisplayBuilder } = require("discord.js");

module.exports = new MessageCommand({
    name: 'ping',
    description: 'Replies with Pong! Latency info.',
    aliases: ['latency', 'ms', 'Ping', 'Latency', 'Ms']
});

module.exports.run = async (client, message, args) => {
        try {
            const container = new ContainerBuilder()
                .setAccentColor(0xB7B7B7)
                .addTextDisplayComponents(text => text.setContent(
                    `### 🏓 Pong!\n` +
                    `**📶 API Latency:** \`${client.ws.ping >= 0 ? Math.round(client.ws.ping) : "N/A"}ms\``
                ));

            await message.reply({
                components: [container],
                flags: MessageFlags.IsComponentsV2
            });
        } catch (error) {
            console.error("❌ Error in ping command:", error);
        }
    }

