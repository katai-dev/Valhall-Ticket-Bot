const { ContainerBuilder, MessageFlags } = require('discord.js');
const config = require('../config');

const autoResponses = {
    'رول': {
        content: `** اصنع الرول الخاصة بك ** <:Shiningstar:1413611938004467764> \n\n* **اولا اختار اسم للورل الخاصة بك ** \n* **ثانيا اختار شكل الرول الخاصة بك من هنا :**\nhttps://emoji.gg/packs/role-icons\nhttps://emoji.gg/`,
        useContainer: true
    },
};

module.exports = {
    name: 'autoresponder_base',
    description: 'Dynamic Autoresponder',
    aliases: Object.keys(autoResponses),
    async execute(client, message, args) {
        try {
            const prefix = config.prefix || '$';
            const commandUsed = message.content.slice(prefix.length).trim().split(/ +/)[0].toLowerCase();

            const responseData = autoResponses[commandUsed];

            if (responseData) {
                if (responseData.useContainer) {
                    const container = new ContainerBuilder()
                        .setAccentColor(0x5865F2)
                        .addTextDisplayComponents(textDisplay =>
                            textDisplay.setContent(responseData.content)
                        );

                    await message.reply({
                        components: [container],
                        flags: MessageFlags.IsComponentsV2
                    });
                } else {
                    // Send as a normal message
                    await message.reply({
                        content: responseData.content
                    });
                }
            }
        } catch (error) {
            console.error("❌ Error in autoresponder:", error);
        }
    }
};
