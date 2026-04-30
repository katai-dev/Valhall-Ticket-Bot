const SlashCommand = require('../../../structures/SlashCommand');
const { SlashCommandBuilder, ContainerBuilder, MessageFlags } = require('discord.js');

module.exports = new SlashCommand({
    data: new SlashCommandBuilder()
        .setName('tickethelp')
        .setDescription('Show all ticket system commands')
});

module.exports.run = async (client, interaction) => {
        try {
            const container = new ContainerBuilder()
                .setAccentColor(0x5865F2)
                .addTextDisplayComponents(text => text.setContent(
                    `## 🎟️ Ticket System — Commands\n\n` +
                    `**🎫 Tickets**\n` +
                    `> \`/new\` — فتح تذكرة لمستخدم (فريق)\n` +
                    `> \`/close [reason]\` — إغلاق التذكرة الحالية\n` +
                    `> \`/rename <name>\` — إعادة تسمية التذكرة\n` +
                    `**👥 Users**\n` +
                    `> \`/adduser @user\` — إضافة مستخدم للتذكرة\n` +
                    `> \`/removeuser @user\` — إزالة مستخدم من التذكرة\n\n` +
                    `**⚙️ Channel**\n` +
                    `> \`/rename <name>\` — إعادة تسمية قناة التذكرة\n` +
                    `> \`/move <category>\` — نقل التذكرة لقسم آخر\n\n` +
                    `**📊 Stats**\n` +
                    `> \`/stats\` — إحصائيات النظام\n\n` +
                    `**🏆 Points**\n` +
                    `> \`/mypoints\` · \`/staffpoints\` · \`/staffrank\`\n` +
                    `> \`/increasepoints\` · \`/decreasepoints\``
                ));

            await interaction.reply({
                components: [container],
                flags: MessageFlags.IsComponentsV2
            });
        } catch (error) {
            console.error(error);
        }
    }

