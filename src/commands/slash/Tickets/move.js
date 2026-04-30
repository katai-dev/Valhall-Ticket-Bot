const SlashCommand = require('../../../structures/SlashCommand');
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const Ticket = require('../../../database/models/Ticket');


module.exports = new SlashCommand({
    data: new SlashCommandBuilder()
        .setName('move')
        .setDescription('Move this ticket to a different support category')
        .addStringOption(opt =>
            opt.setName('category')
                .setDescription('Target category')
                .setRequired(true)
                .addChoices(
                    { name: '📖 الشرح', value: 'guide' },
                    { name: '💬 التواصل', value: 'contact' },
                    { name: '✅ التوثيق', value: 'verify' },
                    { name: '📧 شكوى', value: 'complaint' },
                    { name: '🛡️ شكوى إداري', value: 'staffComplaint' }
                )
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

        const ticket = await Ticket.findOne({ channelId: interaction.channel.id });
        if (!ticket) return interaction.reply({ content: '❌ هذا الأمر يعمل فقط داخل قنوات التذاكر.', ephemeral: true });

        const targetCategory = interaction.options.getString('category');
        const targetCategoryId = config.categories[targetCategory];

        if (!targetCategoryId || targetCategoryId === 'CATEGORY_ID') {
            return interaction.reply({ content: '❌ القسم المحدد غير مُهيأ في `config`.', ephemeral: true });
        }

        if (ticket.category === targetCategory) {
            return interaction.reply({ content: '⚠️ التذكرة موجودة بالفعل في هذا القسم.', ephemeral: true });
        }

        const oldCategory = ticket.category;
        const oldRoleId = config.categoryRoles?.[oldCategory];
        const newRoleId = config.categoryRoles?.[targetCategory];

        await interaction.channel.setParent(targetCategoryId, { lockPermissions: false }).catch(() => null);
        await Ticket.updateOne({ channelId: interaction.channel.id }, { category: targetCategory });

        // Remove old category role permissions
        if (oldRoleId && oldRoleId !== 'ROLE_ID_HERE' && oldRoleId !== newRoleId) {
            await interaction.channel.permissionOverwrites.delete(oldRoleId).catch(() => null);
        }

        // Add new category role permissions
        if (newRoleId && newRoleId !== 'ROLE_ID_HERE') {
            await interaction.channel.permissionOverwrites.edit(newRoleId, {
                ViewChannel: true,
                SendMessages: true,
                ReadMessageHistory: true
            }).catch(() => null);
        }

        await interaction.reply({
            content: `📦 تم نقل التذكرة إلى قسم \`${targetCategory}\` بواسطة ${interaction.user}.`
        });
    }

