const MessageCommand = require('../../../structures/MessageCommand');
const { ContainerBuilder, MessageFlags } = require("discord.js");
const pointsManager = require('../../../database/Functions/PointsManager');

module.exports = new MessageCommand({
    name: 'staffpoints',
    description: 'Displays the staff rank based on points.',
    aliases: ['topstaff', 'ranks', 'spoints']
});

module.exports.run = async (client, message, args) => {
        try {
            const allUsers = await pointsManager.getTop();
            const LTR = "\u200E";
            const description = allUsers
                .map((user, index) => {
                    const position = `\`${index + 1}\``;
                    return `${LTR}${position} ${LTR}<@${user.userId}> — ${LTR}**${user.points.toLocaleString()}** pts`;
                })
                .join("\n");

            const container = new ContainerBuilder()
                .setAccentColor(0x2b2d31)
                .addTextDisplayComponents(text => text.setContent(
                    `### 🏆 Staff Points\n` +
                    `> Points for all staff members (${allUsers.length} staff)\n\n` +
                    (description || "No data available.")
                ));

            await message.reply({
                components: [container],
                flags: MessageFlags.IsComponentsV2,
                allowedMentions: { parse: [] }
            });
        } catch (error) {
            console.error(error);
        }
    }

