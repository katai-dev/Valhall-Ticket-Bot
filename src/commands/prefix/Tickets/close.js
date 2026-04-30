const MessageCommand = require('../../../structures/MessageCommand');
const {
    ContainerBuilder,
    MessageFlags,
    ButtonStyle,
    ActionRowBuilder,
    ButtonBuilder
} = require('discord.js');
const Ticket = require('../../../database/models/Ticket');
const { sendLog } = require('../../../utils/ticketLogger');
const { safeRename } = require('../../../utils/safeRename');


module.exports = new MessageCommand({
    name: 'close',
    description: 'Close (archive) the current ticket',
    aliases: ['ticketclose', 'closeticket', 'اغلاق', 'close']
});

module.exports.run = async (client, message, args) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = interaction?.guildId ? await GuildSettings.getOrCreate(interaction.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

        const isStaff = message.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id));
        if (!isStaff) return message.reply('⛔ فقط الفريق يمكنهم إغلاق التذاكر.');

        const ticketData = await Ticket.findOne({ channelId: message.channel.id, status: 'open' });
        if (!ticketData) return message.reply('❌ هذه التذكرة مغلقة بالفعل أو غير مسجلة.');

        client.closeLocks = client.closeLocks || new Set();
        if (client.closeLocks.has(message.channel.id)) {
            return message.reply('⏳ التذكرة قيد الإغلاق بالفعل، يرجى الانتظار...');
        }
        client.closeLocks.add(message.channel.id);

        const reason = args.join(' ') || 'لا يوجد سبب محدد';
        const targetChannel = message.channel;
        const targetGuild = message.guild;
        const closedBy = message.author;
        const savedTicket = ticketData;

        try {
            await message.delete().catch(() => null);
        } catch (e) {}

        const { executeClose } = require('../../../utils/closeTicketLogic');
        await executeClose(client, savedTicket, targetChannel, targetGuild, closedBy, reason);
    }

