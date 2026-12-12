const MessageCommand = require('../../../structures/MessageCommand');
const { ContainerBuilder, MessageFlags } = require("discord.js");
const PointsManager = require('../../../database/Functions/PointsManager');

module.exports = new MessageCommand({
    name: 'mypoints',
    description: 'Shows your current points.',
    aliases: ['myp', 'mypoints', 'myPoints', 'MyPoints', 'MyP', 'mpoints']
});

module.exports.run = async (client, message, args) => {
        try {
            const targetUser = message.mentions.users.first() || client.users.cache.get(args[0]) || message.author;
            const points = await PointsManager.getPoints(targetUser.id);

            const leaderboardRank = await PointsManager.getUserRank(targetUser.id);

            const container = new ContainerBuilder()
                .setAccentColor(0x2ecc71)
                .addTextDisplayComponents(text => text.setContent(
                    `## 🎫 Staff Ticket Points\n` +
                    `### ${points.toLocaleString()} Tickets Resolved\n\n` +
                    `Thank you for your dedication to helping our community!\n\n` +
                    `**✅ Staff Tickets Resolved:** \`${points.toLocaleString()}\` tickets\n` +
                    `**🏅 Staff Rank:** \`#${leaderboardRank}\``
                ))
                .addSeparatorComponents(sep => sep)
                .addTextDisplayComponents(text => text.setContent(
                    `*Staff Ticket System*`
                ));

            await message.reply({
                components: [container],
                flags: MessageFlags.IsComponentsV2
            });
        } catch (error) {
            console.error("❌ Error in mypoints command:", error);

            const errorContainer = new ContainerBuilder()
                .setAccentColor(0xe74c3c)
                .addTextDisplayComponents(text => text.setContent(`⚠️ An error occurred while fetching your points!`));

            await message.reply({
                components: [errorContainer],
                flags: MessageFlags.IsComponentsV2
            }).catch(() => null);
        }
    }

