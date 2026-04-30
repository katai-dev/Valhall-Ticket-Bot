const MessageCommand = require('../../../structures/MessageCommand');
const { ContainerBuilder, MessageFlags } = require('discord.js');
const Ticket = require('../../../database/models/Ticket');
module.exports = new MessageCommand({
    name: 'stats',
    description: 'Show ticket system statistics',
    aliases: ['statistics', 'infobot', 'ticketST']
});

module.exports.run = async (client, message, args) => {
        try {
            const botMessage = await message.reply('جاري جلب الإحصائيات...');

            const [
                totalTickets,
                openTickets,
                closedTickets,
                helpCount,
                adminCount,
                ordersCount,
                complaintCount,
                staffComplaintCount
            ] = await Promise.all([
                Ticket.countDocuments({}),
                Ticket.countDocuments({ status: 'open' }),
                Ticket.countDocuments({ status: 'closed' }),
                Ticket.countDocuments({ category: 'guide' }),
                Ticket.countDocuments({ category: 'contact' }),
                Ticket.countDocuments({ category: 'verify' }),
                Ticket.countDocuments({ category: 'complaint' }),
                Ticket.countDocuments({ category: 'staffComplaint' })
            ]);

            const topStaff = await Ticket.aggregate([
                { $match: { claimedBy: { $ne: null } } },
                { $group: { _id: '$claimedBy', count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 5 }
            ]);


            const topStaffLines = topStaff.length
                ? topStaff.map((s, i) => `\`${i + 1}.\` <@${s._id}> — ${s.count} تذكرة`).join('\n')
                : '> لا توجد بيانات بعد';

            const statsContainer = new ContainerBuilder()
                .setAccentColor(0x5865F2)
                .addTextDisplayComponents(text => text.setContent(
                    `## 📊 إحصائيات نظام التذاكر`
                ))
                .addSeparatorComponents(sep => sep)
                .addTextDisplayComponents(text => text.setContent(
                    `**جميع التذاكر**\n` +
                    `> 📋 الإجمالي: **${totalTickets}**\n` +
                    `> 🟢 مفتوحة: **${openTickets}**\n` +
                    `> 🔴 مغلقة: **${closedTickets}**`
                ))
                .addSeparatorComponents(sep => sep)
                .addTextDisplayComponents(text => text.setContent(
                    `**حسب القسم**\n` +
                    `> 📖 الشرح: **${helpCount}**\n` +
                    `> 💬 التواصل: **${adminCount}**\n` +
                    `> ✅ التوثيق: **${ordersCount}**\n` +
                    `> 📧 شكوى: **${complaintCount}**\n` +
                    `> 🛡️ شكوى إداري: **${staffComplaintCount}**`
                ))
                .addSeparatorComponents(sep => sep)
                .addTextDisplayComponents(text => text.setContent(
                    `**أكثر المستلِمين نشاطاً** 🏆\n${topStaffLines}`
                ));

            await botMessage.edit({
                content: null,
                components: [statsContainer],
                flags: MessageFlags.IsComponentsV2,
                allowedMentions: { parse: [] }
            });
        } catch (error) {
            console.error(error);
            message.reply('حدث خطأ أثناء عرض الإحصائيات.').catch(() => null);
        }
    }

