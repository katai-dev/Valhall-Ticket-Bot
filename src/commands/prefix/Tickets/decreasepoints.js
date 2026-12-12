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
        return message.reply("⛔ You do not have permission to use this command.");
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
                `## ❌ Points Deducted from Staff\n` +
                `**${targetUser.tag}**\n` +
                `**<@${targetUser.id}>**\n` +
                `### 🎫 ${points.toLocaleString()} tickets\n\n` +
                `**${amount.toLocaleString()}** point(s) deducted`
            ))
            .addSeparatorComponents(sep => sep)
            .addTextDisplayComponents(text => text.setContent(
                `**🎟️ Previous Points:** \`${(points + amount).toLocaleString()}\`\n` +
                `**➖ Points Deducted:** \`${amount.toLocaleString()}\`\n` +
                `**🎫 Current Points:** \`${points.toLocaleString()}\``
            ))
            .addSeparatorComponents(sep => sep)
            .addTextDisplayComponents(text => text.setContent(
                `*Deducted by ${message.author.tag}*`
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
            .addTextDisplayComponents(text => text.setContent(`⚠️ An error occurred while deducting points!`));

        await message.reply({
            components: [errorContainer],
            flags: MessageFlags.IsComponentsV2
        }).catch(() => null);
    }
}

