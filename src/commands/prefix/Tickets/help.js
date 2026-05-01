const MessageCommand = require('../../../structures/MessageCommand');
const { ContainerBuilder, MessageFlags } = require('discord.js');

module.exports = new MessageCommand({
    name: 'help',
    description: 'Show all ticket system commands',
    aliases: ['thelp', 'ticketcommands', 'tickethelp']
});

module.exports.run = async (client, message, args) => {
    try {
        const prefix = client.config.commands.prefix.symbol || '$';
        const container = new ContainerBuilder()
            .setAccentColor(0x5865F2)
            .addTextDisplayComponents(text => text.setContent(
                `## 🎟️ Ticket System — Commands\n\n` +
                `**🎫 Tickets**\n` +
                `> \`/new\` · \`${prefix}new\` — فتح تذكرة لمستخدم\n` +
                `> \`/close\` · \`${prefix}close\` — إغلاق التذكرة الحالية\n` +
                `> \`/open\` · \`${prefix}open\` — إعادة فتح تذكرة مغلقة\n` +
                `> \`/delete\` · \`${prefix}delete\` — حذف التذكرة نهائياً\n` +
                `> \`/userhelp\` · \`${prefix}userhelp\` — قائمة الدعم للمستخدمين\n\n` +
                `**👥 Users**\n` +
                `> \`/adduser\` · \`${prefix}adduser\` — إضافة مستخدم للتذكرة\n` +
                `> \`/removeuser\` · \`${prefix}remove\` — إزالة مستخدم من التذكرة\n\n` +
                `**⚙️ Administration**\n` +
                `> \`/rename\` · \`${prefix}rename\` — إعادة تسمية التذكرة\n` +
                `> \`/move\` — نقل التذكرة لقسم آخر *(Slash Only)*\n` +
                `> \`${prefix}setup\` — إعداد نظام التذاكر بالكامل *(Prefix Only)*\n\n` +
                `**🏆 Staff Points**\n` +
                `> \`/mypoints\` · \`${prefix}mypoints\` — عرض نقاطك\n` +
                `> \`/staffpoints\` · \`${prefix}staffpoints\` — عرض نقاط إداري معين\n` +
                `> \`/staffrank\` · \`${prefix}staffrank\` — ترتيب الإداريين حسب النقاط\n` +
                `> \`/increasepoints\` · \`${prefix}increasepoints\` — إضافة نقاط\n` +
                `> \`/decreasepoints\` · \`${prefix}decreasepoints\` — خصم نقاط\n\n` +
                `**📊 System & Utilities**\n` +
                `> \`/stats\` · \`${prefix}stats\` — إحصائيات التذاكر\n` +
                `> \`/ping_slash\` · \`${prefix}ping\` — سرعة البوت (Ping)\n` +
                `> \`${prefix}role\` · \`${prefix}رول\` — نظام الردود التلقائية *(Prefix Only)*`
            ));

        await message.reply({
            components: [container],
            flags: MessageFlags.IsComponentsV2
        });
    } catch (error) {
        console.error(error);
    }
}
