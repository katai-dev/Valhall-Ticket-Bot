const MessageCommand = require('../../../structures/MessageCommand');
const { PermissionFlagsBits } = require('discord.js');
const Ticket = require('../../../database/models/Ticket');


module.exports = new MessageCommand({
    name: 'remove',
    description: 'Remove a user from the current ticket channel',
    aliases: ['removeuser', 'remove', 'Remove', 'RemoveUser', 'removeuser', 'RemoveUser'],
    deleteCommand: true,
});

module.exports.run = async (client, message, args) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = message?.guildId ? await GuildSettings.getOrCreate(message.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

    const isStaff = message.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id))
        || message.member.permissions.has(PermissionFlagsBits.Administrator);
    if (!isStaff) return message.reply('⛔ Only staff members can use this command.');

    const ticket = await Ticket.findOne({ channelId: message.channel.id });
    if (!ticket) return message.reply('❌ This command only works inside ticket channels.');

    const user = message.mentions.users.first() || client.users.cache.get(args[0]);
    if (!user) return message.reply('❌ Please mention a user or provide their ID.');

    if (user.id === ticket.userId) {
        return message.reply('⚠️ You cannot remove the ticket owner.');
    }

    await message.channel.permissionOverwrites.edit(user.id, {
        ViewChannel: null,
        SendMessages: null,
        ReadMessageHistory: null
    }).catch(() => null);

    await message.reply(`✅ ${user} has been removed from the ticket.`);
}

