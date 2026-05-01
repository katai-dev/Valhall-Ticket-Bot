const MessageCommand = require('../../../structures/MessageCommand');
const { ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = new MessageCommand({
    name: 'new',
    description: 'Open a new ticket for a user',
    aliases: ['newticket', 'n'],
    deleteCommand: true,
});

module.exports.run = async (client, message, args) => {
    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = message?.guildId ? await GuildSettings.getOrCreate(message.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

    const isStaff = message.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id))
        || message.member.permissions.has(PermissionFlagsBits.Administrator);

    if (!isStaff) return message.reply({ content: '⛔ فقط الفريق يمكنهم استخدام هذا الأمر.' });

    const targetUser = message.mentions.users.first() || client.users.cache.get(args[0]);

    if (!targetUser) {
        return message.reply({ content: '❌ يرجى الإشارة إلى مستخدم (Mention) لفتح التذكرة له.' });
    }

    if (targetUser.bot) {
        return message.reply({ content: '❌ لا يمكنك فتح تذكرة لبوت.' });
    }

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId(`new_ticket_category_${targetUser.id}`)
        .setPlaceholder('اختر القسم المناسب...')
        .addOptions(
            new StringSelectMenuOptionBuilder()
                .setLabel('📖 الشرح')
                .setValue('guide')
                .setDescription('تذكرة استفسار عن الشرح'),
            new StringSelectMenuOptionBuilder()
                .setLabel('💬 التواصل')
                .setValue('contact')
                .setDescription('تواصل مع الإدارة'),
            new StringSelectMenuOptionBuilder()
                .setLabel('✅ التوثيق')
                .setValue('verify')
                .setDescription('توثيق الطالبات'),
            new StringSelectMenuOptionBuilder()
                .setLabel('📧 شكوى')
                .setValue('complaint')
                .setDescription('تقديم شكوى'),
            new StringSelectMenuOptionBuilder()
                .setLabel('🛡️ شكوى إداري')
                .setValue('staffComplaint')
                .setDescription('شكوى على أحد أفراد الطاقم')
        );

    const row = new ActionRowBuilder().addComponents(selectMenu);

    await message.channel.send({
        content: `🎫 يرجى تحديد القسم الخاص بتذكرة **${targetUser.username}**:`,
        components: [row]
    });
};
