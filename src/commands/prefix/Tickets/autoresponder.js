
const MessageCommand = require('../../../structures/MessageCommand');
const { ContainerBuilder, MessageFlags } = require('discord.js');
const TicketModel = require('../../../database/models/Ticket');

const autoResponses = {
    dn: {
        content: `**Thank you for choosing us!** ❤️ We truly appreciate your support.\n\nWe'd love it if you could leave us a quick review and share your experience!\n\n* **Feedback Channel:**\nhttps://discordapp.com/channels/685097729080164392/1071936356302991460\n\n* **Vouches Channel:**\nhttps://discordapp.com/channels/685097729080164392/1544354777041739827\n\nHope to see you again soon! ❤️`,
        useContainer: true,
        deleteMsg: true,
        ticketUser: true,
    }
};

const processedMessages = new Set();

module.exports = new MessageCommand({
    name: 'autoresponder_base',
    description: 'Dynamic Autoresponder',
    aliases: Object.keys(autoResponses)
});

module.exports.run = async (client, message, args) => {
    if (processedMessages.has(message.id)) return;
    processedMessages.add(message.id);

    try {
        const GuildSettings = client.db.model('GuildSettings');
        const guildSettings = message.guildId
            ? await GuildSettings.getOrCreate(message.guildId)
            : null;

        const config = guildSettings?.modules?.get('tickets') ?? {};
        const prefix = config.prefix || '$';

        const commandUsed = message.content
            .slice(prefix.length)
            .trim()
            .split(/\s+/)[0]
            .toLowerCase();

        const responseData = autoResponses[commandUsed];

        if (!responseData) return;

        let ticketUserId = null;

        if (responseData.ticketUser) {
            const ticket = await TicketModel.findOne({
                channelId: message.channel.id
            });

            ticketUserId = ticket?.userId?.toString() ?? null;
        }

        if (responseData.useContainer) {
            const container = new ContainerBuilder()
                .setAccentColor(0x5865F2)
                .addTextDisplayComponents(textDisplay =>
                    textDisplay.setContent(
                        responseData.content +
                        (ticketUserId ? `\n\n<@${ticketUserId}>` : '')
                    )
                );

            await message.channel.send({
                components: [container],
                allowedMentions: {
                    users: ticketUserId ? [ticketUserId] : []
                },
                flags: MessageFlags.IsComponentsV2
            });

        } else {
            await message.channel.send({
                content: responseData.content +
                    (ticketUserId ? `\n<@${ticketUserId}>` : ''),
                allowedMentions: {
                    users: ticketUserId ? [ticketUserId] : []
                }
            });
        }

        if (responseData.deleteMsg) {
            await message.delete().catch(() => null);
        }

    } catch (error) {
        client.logger?.error?.(`AutoResponder Error: ${error.stack || error}`);
    }
};
