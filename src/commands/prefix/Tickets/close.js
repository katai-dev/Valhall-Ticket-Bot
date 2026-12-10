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
    aliases: ['ticketclose', 'closeticket', 'close'],
    deleteCommand: true,
});

module.exports.run = async (client, message, args) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = message?.guildId ? await GuildSettings.getOrCreate(message.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

    const isStaff = message.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id));
    if (!isStaff) return message.reply('⛔ Only staff members can close tickets.');

    const ticketData = await Ticket.findOne({ channelId: message.channel.id, status: 'open' });
    if (!ticketData) return message.reply('❌ This ticket is already closed or not registered.');

    client.closeLocks = client.closeLocks || new Set();
    if (client.closeLocks.has(message.channel.id)) {
        return message.reply('⏳ This ticket is already being closed, please wait...');
    }
    client.closeLocks.add(message.channel.id);

    const reason = args.join(' ') || 'No reason provided';
    const targetChannel = message.channel;
    const targetGuild = message.guild;
    const closedBy = message.author;
    const savedTicket = ticketData;

    try {
        await message.delete().catch(() => null);
    } catch (e) { }

    const { executeClose } = require('../../../utils/closeTicketLogic');
    await executeClose(client, savedTicket, targetChannel, targetGuild, closedBy, reason);
}

