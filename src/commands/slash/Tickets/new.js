const SlashCommand = require('../../../structures/SlashCommand');
const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ChannelType,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    MessageFlags
} = require('discord.js');
const Ticket = require('../../../database/models/Ticket');
const Counter = require('../../../database/models/Counter');
const { sendLog } = require('../../../utils/ticketLogger');


const CATEGORY_LABELS = {
    guide: 'الشرح',
    contact: 'التواصل',
    verify: 'التوثيق',
    complaint: 'الشكاوي',
    staffComplaint: 'الشكاوي الادارية'
};

module.exports = new SlashCommand({
    data: new SlashCommandBuilder()
        .setName('new')
        .setDescription('Open a ticket on behalf of a user (staff only)')
        .addStringOption(opt =>
            opt.setName('category')
                .setDescription('Ticket category')
                .setRequired(true)
                .addChoices(
                    { name: '📖 الشرح', value: 'guide' },
                    { name: '💬 التواصل', value: 'contact' },
                    { name: '✅ التوثيق', value: 'verify' },
                    { name: '📧 شكوى', value: 'complaint' },
                    { name: '🛡️ شكوى إداري', value: 'staffComplaint' }
                )
        )
        .addUserOption(opt =>
            opt.setName('user')
                .setDescription('User to open the ticket for (defaults to yourself)')
                .setRequired(false)
        )
        .addStringOption(opt =>
            opt.setName('subject')
                .setDescription('Ticket subject')
                .setRequired(false)
                .setMaxLength(100)
        )
});

module.exports.run = async (client, interaction) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = interaction?.guildId ? await GuildSettings.getOrCreate(interaction.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

        const isStaff = interaction.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id))
            || interaction.member.permissions.has(PermissionFlagsBits.Administrator);
        if (!isStaff) return interaction.reply({ content: '⛔ فقط الفريق يمكنهم استخدام هذا الأمر.', ephemeral: true });

        await interaction.deferReply({ ephemeral: true });

        const categoryType = interaction.options.getString('category');
        const targetUser = interaction.options.getUser('user') || interaction.user;
        const subject = interaction.options.getString('subject') || 'تذكرة مفتوحة بواسطة الفريق';

        const parentId = config.categories[categoryType];
        if (!parentId || parentId === 'CATEGORY_ID') {
            return interaction.editReply({ content: '❌ هذا القسم غير مُهيأ في `config`.' });
        }

        try {
            const categoryCount = await Counter.nextCount(interaction.guild.id, categoryType);
            const globalNumber = await Counter.nextCount(interaction.guild.id, 'global');

            const channel = await interaction.guild.channels.create({
                name: `ticket-${globalNumber}`,
                type: ChannelType.GuildText,
                parent: parentId,
                permissionOverwrites: [
                    { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
                    {
                        id: targetUser.id,
                        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
                    }
                ]
            });

            // Per-category role: access + ping
            const categoryRoleId = config.categoryRoles?.[categoryType];
            if (categoryRoleId && categoryRoleId !== 'ROLE_ID_HERE') {
                await channel.permissionOverwrites.edit(categoryRoleId, {
                    ViewChannel: true, SendMessages: true, ReadMessageHistory: true
                }).catch(() => null);
            }

            // Tickets Manager: access, no ping
            const managerRoleId = config.ticketsManagerRole;
            if (managerRoleId && managerRoleId !== 'ROLE_ID_HERE') {
                await channel.permissionOverwrites.edit(managerRoleId, {
                    ViewChannel: true, SendMessages: true, ReadMessageHistory: true
                }).catch(() => null);
            }

            // Staff roles: access, no ping
            for (const roleId of ALLOWED_ROLES) {
                if (roleId && roleId !== 'ROLE_ID_HERE') {
                    await channel.permissionOverwrites.edit(roleId, {
                        ViewChannel: true, SendMessages: true, ReadMessageHistory: true
                    }).catch(() => null);
                }
            }

            const pingMention = (categoryRoleId && categoryRoleId !== 'ROLE_ID_HERE')
                ? `<@&${categoryRoleId}>` : '';
            await Ticket.create({
                ticketNumber: globalNumber,
                userId: targetUser.id,
                channelId: channel.id,
                category: categoryType,
                subject: subject,
                status: 'open'
            });

            await sendLog(client, interaction.guild, 'OPEN', {
                ticketNumber: globalNumber,
                user: targetUser,
                channel,
                category: categoryType
            });

            const staffMentions = ALLOWED_ROLES
                .filter(id => id && id !== 'ROLE_ID_HERE')
                .map(id => `<@&${id}>`)
                .join(' ');

            const ticketNum = `#${String(globalNumber).padStart(4, '0')}`;
            const categoryLabel = CATEGORY_LABELS[categoryType] || categoryType;

            // ── Welcome Message (V2 Container) ───────────────────────────
            const welcomeCard = new ContainerBuilder()
                .setAccentColor(0x2b2d31)
                .addTextDisplayComponents((td) =>
                    td.setContent(
                        `## 🎫 مرحباً بك في التذكرة ${ticketNum}\n` +
                        `مرحباً ${targetUser} 👋 — **شكراً لتواصلك معنا!**\n` +
                        `فريق الدعم سيكون معك في أقرب وقت ممكن.\n\n` +
                        `**القسم:** ${categoryLabel}\n\n` +
                        `**الموضوع:** ${subject}\n\n` +
                        `> **الرجاء الانتظار وعدم عمل منشن للإدارة، شكراً لصبرك.**\n` +
                        (pingMention ? `> ${pingMention}` : '')
                    )
                );


            welcomeCard.addActionRowComponents(row => row.addComponents(
                new ButtonBuilder()
                    .setLabel('استلام (Claim)')
                    .setCustomId('staffButton')
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setLabel('إغلاق (Close)')
                    .setCustomId('ticket_close')
                    .setStyle(ButtonStyle.Danger)
            ));

            await channel.send({
                components: [welcomeCard],
                allowedMentions: {
                    users: [targetUser.id],
                    roles: (categoryRoleId && categoryRoleId !== 'ROLE_ID_HERE') ? [categoryRoleId] : []
                },
                flags: MessageFlags.IsComponentsV2
            });

            await interaction.editReply({ content: `✅ تم فتح التذكرة لـ ${targetUser}: <#${channel.id}>` });

            // Send DM
            try {
                await targetUser.send(`👋 مرحباً!\n✅ تم فتح تذكرة لك بواسطة الفريق في قسم **${categoryLabel}**.\nرابط التذكرة: <#${channel.id}>`);
            } catch (dmError) {
                // Ignore DM error
            }

        } catch (e) {
            console.error('/new error:', e);
            await interaction.editReply({ content: '❌ حدث خطأ أثناء فتح التذكرة.' });
        }
    }

