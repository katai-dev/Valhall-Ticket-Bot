const MessageCommand = require('../../../structures/MessageCommand');
const { ContainerBuilder, MessageFlags } = require('discord.js');

const autoResponses = {
    'رول': {
        content: `** اصنع الرول الخاصة بك ** <:Shiningstar:1413611938004467764> \n\n* **اولا اختار اسم للورل الخاصة بك ** \n* **ثانيا اختار شكل الرول الخاصة بك من هنا :**\nhttps://emoji.gg/`,
        useContainer: false,
        deleteMsg: true,
    },
    'role': {
        content: `** اصنع الرول الخاصة بك ** <:Shiningstar:1413611938004467764> \n\n* **اولا اختار اسم للورل الخاصة بك ** \n* **ثانيا اختار شكل الرول الخاصة بك من هنا :**\nhttps://emoji.gg/`,
        useContainer: false,
        deleteMsg: true,
    }
};

module.exports = new MessageCommand({
    name: 'autoresponder_base',
    description: 'Dynamic Autoresponder',
    aliases: Object.keys(autoResponses)
});

module.exports.run = async (client, message, args) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = message?.guildId ? await GuildSettings.getOrCreate(message.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

    try {
        const prefix = config.prefix || '$';
        const commandUsed = message.content.slice(prefix.length).trim().split(/ +/)[0].toLowerCase();
        const channel = message.channel;
        const responseData = autoResponses[commandUsed];

        if (responseData) {
            if (responseData.useContainer) {
                const container = new ContainerBuilder()
                    .setAccentColor(0x5865F2)
                    .addTextDisplayComponents(textDisplay =>
                        textDisplay.setContent(responseData.content)
                    );

                await channel.send({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2
                });
                if (responseData.deleteMsg) {
                    await message.delete().catch(() => null);
                }
            } else {
                // Send as a normal message
                await channel.send({
                    content: responseData.content
                });
                if (responseData.deleteMsg) {
                    await message.delete().catch(() => null);
                }
            }
        }
    } catch (error) {
        console.error("❌ Error in autoresponder:", error);
    }
}
