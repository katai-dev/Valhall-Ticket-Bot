const MessageCommand = require('../../../structures/MessageCommand');
const { ContainerBuilder, MessageFlags } = require('discord.js');

module.exports = new MessageCommand({
    name: 'tickethelp',
    description: 'Show all ticket system commands',
    aliases: ['thelp', 'ticketcommands', 'tickethelp', 'TicketHelp', 'TicketHelp', 'TicketCommands', 'ticketcommands', 'TicketCommands']
});

module.exports.run = async (client, message, args) => {
        try {
            const container = new ContainerBuilder()
                .setAccentColor(0x5865F2)
                .addTextDisplayComponents(text => text.setContent(
                    `## 🎟️ Ticket System — Commands\n\n` +
                    `**🎫 Tickets**\n` +
                    `> \`/new\` · \`!new\` — فتح تذكرة لمستخدم (فريق)\n` +
                    `> \`/close [reason]\` · \`!close\` — إغلاق التذكرة الحالية\n` +
                    `**👥 Users**\n` +
                    `> \`/adduser @user\` · \`!adduser @user\` — إضافة مستخدم للتذكرة\n` +
                    `> \`/removeuser @user\` · \`!remove @user\` — إزالة مستخدم من التذكرة\n\n` +
                    `**⚙️ Channel**\n` +
                    `> \`/rename <name>\` · \`!rename <name>\` — إعادة تسمية قناة التذكرة\n` +
                    `> \`/move <category>\` — نقل التذكرة لقسم آخر\n\n` +
                    `**📊 Stats**\n` +
                    `> \`/stats\` · \`!stats\` — إحصائيات النظام\n\n` +
                    `**🏆 Points**\n` +
                    `> \`/mypoints\` · \`!mypoints\`\n` +
                    `> \`/staffpoints\` · \`!staffpoints\`\n` +
                    `> \`/staffrank\` · \`!staffrank\`\n` +
                    `> \`/increasepoints\` · \`!increasepoints\`\n` +
                    `> \`/decreasepoints\` · \`!decreasepoints\``
                ));

            await message.reply({
                components: [container],
                flags: MessageFlags.IsComponentsV2
            });
        } catch (error) {
            console.error(error);
        }
    }

