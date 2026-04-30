const MessageCommand = require('../../../structures/MessageCommand');
const { PermissionFlagsBits } = require('discord.js');
const Ticket = require('../../../database/models/Ticket');


module.exports = new MessageCommand({
    name: 'adduser',
    description: 'Add a user to the current ticket channel',
    aliases: ['add', 'اضافة']
});

module.exports.run = async (client, message, args) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = interaction?.guildId ? await GuildSettings.getOrCreate(interaction.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

        const isStaff = message.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id))
            || message.member.permissions.has(PermissionFlagsBits.Administrator);
        if (!isStaff) return message.reply('⛔ فقط الفريق يمكنهم استخدام هذا الأمر.');

        const ticket = await Ticket.findOne({ channelId: message.channel.id });
        if (!ticket) return message.reply('❌ هذا الأمر يعمل فقط داخل قنوات التذاكر.');

        const user = message.mentions.users.first() || client.users.cache.get(args[0]);
        if (!user) return message.reply('❌ يرجى الإشارة إلى شخص أو إدخال الآي دي الخاص به.');

        await message.channel.permissionOverwrites.edit(user.id, {
            ViewChannel: true,
            SendMessages: true,
            ReadMessageHistory: true
        }).catch(() => null);

        await message.reply(`✅ تم إضافة ${user} إلى التذكرة.`);
    }

