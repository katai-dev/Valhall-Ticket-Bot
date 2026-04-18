const { PermissionFlagsBits } = require('discord.js');
const Ticket = require('../models/Ticket');
const config = require('../config');
const { executeOpen } = require('../utils/openTicketLogic');

const ALLOWED_ROLES = config.staffRoles || [];

module.exports = {
    name: 'open',
    description: 'Reopen a closed ticket',
    aliases: ['ticketopen', 'reopen', 'فتح', 'فتح-التذكرة'],
    async execute(client, message, args) {
        try {
            const isStaff = message.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id))
                || message.member.permissions.has(PermissionFlagsBits.Administrator);
            if (!isStaff) return message.reply('⛔ فقط فريق العمل يمكنهم إعادة فتح التذاكر.').then(m => setTimeout(() => m.delete().catch(() => null), 5000));

            const ticketData = await Ticket.findOne({ channelId: message.channel.id });
            if (!ticketData) return message.reply('❌ لم يتم العثور على بيانات لهذه التذكرة.');
            if (ticketData.status === 'open') return message.reply('⚠️ هذه التذكرة مفتوحة بالفعل.');

            // Delete the trigger message to keep it clean
            await message.delete().catch(() => null);

            const result = await executeOpen(client, message.guild, message.channel, message.author);

            if (!result.success) {
                await message.channel.send('❌ حدث خطأ أثناء إعادة فتح التذكرة.').then(m => setTimeout(() => m.delete().catch(() => null), 5000));
            }

        } catch (error) {
            console.error('!open error:', error);
            message.reply('❌ حدث خطأ داخلي.').catch(() => null);
        }
    }
};
