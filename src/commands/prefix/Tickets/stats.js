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
            const botMessage = await message.reply('Fetching statistics...');

            const [
                totalTickets,
                openTickets,
                closedTickets,
                orderCount,
                supportCount,
                contactCount,
                complaintCount
            ] = await Promise.all([
                Ticket.countDocuments({}),
                Ticket.countDocuments({ status: 'open' }),
                Ticket.countDocuments({ status: 'closed' }),
                Ticket.countDocuments({ category: 'order' }),
                Ticket.countDocuments({ category: 'support' }),
                Ticket.countDocuments({ category: 'contact' }),
                Ticket.countDocuments({ category: 'complaint' })
            ]);

            const topStaff = await Ticket.aggregate([
                { $match: { claimedBy: { $ne: null } } },
                { $group: { _id: '$claimedBy', count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 5 }
            ]);


            const topStaffLines = topStaff.length
                ? topStaff.map((s, i) => `\`${i + 1}.\` <@${s._id}> — ${s.count} tickets`).join('\n')
                : '> No data yet';

            const statsContainer = new ContainerBuilder()
                .setAccentColor(0x5865F2)
                .addTextDisplayComponents(text => text.setContent(
                    `## 📊 Ticket System Statistics`
                ))
                .addSeparatorComponents(sep => sep)
                .addTextDisplayComponents(text => text.setContent(
                    `**All Tickets**\n` +
                    `> 📋 Total: **${totalTickets}**\n` +
                    `> 🟢 Open: **${openTickets}**\n` +
                    `> 🔴 Closed: **${closedTickets}**`
                ))
                .addSeparatorComponents(sep => sep)
                .addTextDisplayComponents(text => text.setContent(
                    `**By Category**\n` +
                    `> 📦 Order: **${orderCount}**\n` +
                    `> 🛠️ Support: **${supportCount}**\n` +
                    `> 💬 Contact: **${contactCount}**\n` +
                    `> ❗ Complaint: **${complaintCount}**`
                ))
                .addSeparatorComponents(sep => sep)
                .addTextDisplayComponents(text => text.setContent(
                    `**Most Active Claimers** 🏆\n${topStaffLines}`
                ));

            await botMessage.edit({
                content: null,
                components: [statsContainer],
                flags: MessageFlags.IsComponentsV2,
                allowedMentions: { parse: [] }
            });
        } catch (error) {
            console.error(error);
            message.reply('An error occurred while displaying statistics.').catch(() => null);
        }
    }

