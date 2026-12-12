const MessageCommand = require('../../../structures/MessageCommand');
const { ContainerBuilder, MessageFlags, PermissionFlagsBits } = require("discord.js");
const PointsManager = require('../../../database/Functions/PointsManager');
const GuildSettings = require('../../../database/models/GuildSettings');

module.exports = new MessageCommand({
    name: 'increasepoints',
    description: 'No description',
    aliases: ['istaff', 'addpoints'],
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

        const points = await PointsManager.addPoints(userId, amount, client, message.author.id, message.guildId);

        const container = new ContainerBuilder()
            .setAccentColor(0x2ecc71)
            .addTextDisplayComponents(text => text.setContent(
                `## ✅ Staff Points Updated Successfully\n` +
                `**${targetUser.tag}**\n` +
                `**<@${targetUser.id}>**\n` +
                `### 🎫 ${points.toLocaleString()} tickets\n\n` +
                `**+${amount.toLocaleString()}** point(s) added`
            ))
            .addSeparatorComponents(sep => sep)
            .addTextDisplayComponents(text => text.setContent(
                `**🎟️ Previous Points:** \`${(points - amount).toLocaleString()}\`\n` +
                `**➕ Points Added:** \`+${amount.toLocaleString()}\`\n` +
                `**🎫 Current Points:** \`${points.toLocaleString()}\``
            ))
            .addSeparatorComponents(sep => sep)
            .addTextDisplayComponents(text => text.setContent(
                `*Updated by ${message.author.tag}*`
            ));

        await message.reply({
            components: [container],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        });
    } catch (error) {
        console.error("❌ Error in increasepoints command:", error);

        const errorContainer = new ContainerBuilder()
            .setAccentColor(0xe74c3c)
            .addTextDisplayComponents(text => text.setContent(`⚠️ An error occurred while updating points!`));

        await message.reply({
            components: [errorContainer],
            flags: MessageFlags.IsComponentsV2
        }).catch(() => null);
    }
}

