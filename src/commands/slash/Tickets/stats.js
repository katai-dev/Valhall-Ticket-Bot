const SlashCommand = require('../../../structures/SlashCommand');
const { SlashCommandBuilder, ContainerBuilder, SeparatorBuilder, MessageFlags } = require('discord.js');
const Ticket = require('../../../database/models/Ticket');

module.exports = new SlashCommand({
    data: new SlashCommandBuilder()
        .setName('stats')
        .setDescription('Show ticket system statistics')
});

module.exports.run = async (client, interaction) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = interaction?.guildId ? await GuildSettings.getOrCreate(interaction.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

        await interaction.deferReply({ ephemeral: false });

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

        // Top 5 staff claimers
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

        await interaction.editReply({
            components: [statsContainer],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        });
    }

