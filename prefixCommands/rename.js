const { PermissionFlagsBits } = require('discord.js');
const Ticket = require('../models/Ticket');
const config = require('../config');

const ALLOWED_ROLES = config.staffRoles || [];

module.exports = {
    name: 'rename',
    description: 'Rename the current ticket channel',
    aliases: ['namechannel', 'rename', 'Rename', 'RenameChannel', 'renamechannel', 'RenameChannel'],
    async execute(client, message, args) {
        const isStaff = message.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id))
            || message.member.permissions.has(PermissionFlagsBits.Administrator);
        if (!isStaff) return message.reply('⛔ فقط الفريق يمكنهم استخدام هذا الأمر.');

        const ticket = await Ticket.findOne({ channelId: message.channel.id });
        if (!ticket) return message.reply('❌ هذا الأمر يعمل فقط داخل قنوات التذاكر.');

        const rawName = args.join('-');
        if (!rawName) return message.reply('❌ الرجاء كتابة اسم القناة الجديد.');

        const safeName = rawName.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff-]/g, '-').slice(0, 90);

        const oldName = message.channel.name;
        await message.channel.setName(safeName).catch(() => null);

        await message.reply(`✏️ تم إعادة تسمية القناة من \`${oldName}\` إلى \`${safeName}\`.`);
    }
};
