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

        // Top 5 staff claimers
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

        await interaction.editReply({
            components: [statsContainer],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        });
    }

