const MessageCommand = require('../../../structures/MessageCommand');
const { ContainerBuilder, MessageFlags, PermissionFlagsBits } = require("discord.js");
const PointsManager = require('../../../database/Functions/PointsManager');
const GuildSettings = require('../../../database/models/GuildSettings');

module.exports = new MessageCommand({
    name: 'decreasepoints',
    description: 'No description',
    aliases: ['dstaff', 'removepoints'],
    deleteCommand: true,
});

module.exports.run = async (client, message, args) => {
    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = message?.guildId ? await GuildSettings.getOrCreate(message.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const managersIds = config.pointsManagers ?? [];
    // ─────────────────────────────────────────────────────────────────

    if (!managersIds.includes(message.author.id)) {
        return message.reply("⛔ لا تملك الصلاحية لاستخدام هذا الأمر.");
    }

    try {
        const targetUser = message.mentions.users.first() || client.users.cache.get(args[0]) || message.author;
        const userId = targetUser.id;
        let amount = parseInt(args[1] || args[0]);
        if (isNaN(amount) || amount <= 0) amount = 1;

        const points = await PointsManager.removePoints(userId, amount, client, message.author.id, message.guildId);

        const container = new ContainerBuilder()
            .setAccentColor(0xe74c3c)
            .addTextDisplayComponents(text => text.setContent(
                `## ❌ تم خصم نقاط من الإداري\n` +
                `**${targetUser.tag}**\n` +
                `**<@${targetUser.id}>**\n` +
                `### 🎫 ${points.toLocaleString()} تذكرة\n\n` +
                `تم خصم **${amount.toLocaleString()}** نقطة`
            ))
            .addSeparatorComponents(sep => sep)
            .addTextDisplayComponents(text => text.setContent(
                `**🎟️ عدد التذاكر السابق:** \`${(points + amount).toLocaleString()}\` نقطة\n` +
                `**➖ النقاط المخصومة:** \`${amount.toLocaleString()}\` نقطة\n` +
                `**🎫 عدد التذاكر الحالي:** \`${points.toLocaleString()}\` نقطة`
            ))
            .addSeparatorComponents(sep => sep)
            .addTextDisplayComponents(text => text.setContent(
                `*تم الخصم بواسطة ${message.author.tag}*`
            ));

        await message.reply({
            components: [container],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        });
    } catch (error) {
        console.error("❌ Error in decreasepoints command:", error);

        const errorContainer = new ContainerBuilder()
            .setAccentColor(0xe74c3c)
            .addTextDisplayComponents(text => text.setContent(`⚠️ حدث خطأ أثناء خصم النقاط!`));

        await message.reply({
            components: [errorContainer],
            flags: MessageFlags.IsComponentsV2
        }).catch(() => null);
    }
}

