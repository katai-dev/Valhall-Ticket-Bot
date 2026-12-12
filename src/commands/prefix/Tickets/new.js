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

    if (!isStaff) return message.reply({ content: '⛔ Only staff members can use this command.' });

    const targetUser = message.mentions.users.first() || client.users.cache.get(args[0]);

    if (!targetUser) {
        return message.reply({ content: '❌ Please mention a user to open a ticket for.' });
    }

    if (targetUser.bot) {
        return message.reply({ content: '❌ You cannot open a ticket for a bot.' });
    }

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId(`new_ticket_category_${targetUser.id}`)
        .setPlaceholder('Select the appropriate category...')
        .addOptions(
            new StringSelectMenuOptionBuilder()
                .setLabel('📦 Order')
                .setValue('order')
                .setDescription('Open an order ticket'),
            new StringSelectMenuOptionBuilder()
                .setLabel('🛠️ Support')
                .setValue('support')
                .setDescription('Technical support or help'),
            new StringSelectMenuOptionBuilder()
                .setLabel('💬 Contact')
                .setValue('contact')
                .setDescription('Contact the staff'),
            new StringSelectMenuOptionBuilder()
                .setLabel('❗ Complaint')
                .setValue('complaint')
                .setDescription('Submit a complaint')
        );

    const row = new ActionRowBuilder().addComponents(selectMenu);

    await message.channel.send({
        content: `🎫 Please select a category for **${targetUser.username}**'s ticket:`,
        components: [row]
    });
};
