const MessageCommand = require('../../../structures/MessageCommand');
const { PermissionFlagsBits } = require('discord.js');
const Ticket = require('../../../database/models/Ticket');


module.exports = new MessageCommand({
    name: 'rename',
    description: 'Rename the current ticket channel',
    aliases: ['namechannel', 'rename', 'Rename', 'RenameChannel', 'renamechannel', 'RenameChannel'],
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

    const rawName = args.join('-');
    if (!rawName) return message.reply('❌ Please provide a new channel name.');

    const safeName = rawName.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 90);

    const oldName = message.channel.name;
    await message.channel.setName(safeName).catch(() => null);

    await message.reply(`✏️ Channel renamed from \`${oldName}\` to \`${safeName}\`.`);
}

