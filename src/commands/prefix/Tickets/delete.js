const MessageCommand = require('../../../structures/MessageCommand');
const { ContainerBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');


module.exports = new MessageCommand({
    name: 'delete',
    description: 'Delete the current ticket channel permanently',
    aliases: ['del', 'deleteticket', 'Delete', 'Del'],
    deleteCommand: true,
});

module.exports.run = async (client, message, args) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = message?.guildId ? await GuildSettings.getOrCreate(message.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

    try {
        const isStaff = message.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id))
            || message.member.permissions.has(PermissionFlagsBits.Administrator);
        if (!isStaff) return message.reply({ content: '⛔ Only staff members can use this command.', ephemeral: true });

        const Ticket = require('../../../database/models/Ticket');
        const ticket = await Ticket.findOne({ channelId: message.channel.id });
        if (!ticket) return message.reply({ content: '❌ This command only works inside ticket channels.', ephemeral: true });

        await message.reply({
            components: [
                new ContainerBuilder()
                    .setAccentColor(0x2b2d31)
                    .addTextDisplayComponents((td) =>
                        td.setContent(
                            `Deleting ticket...\n` +
                            `> This channel will be permanently deleted by ${message.author}.\n` +
                            `\n` +
                            `Deletion in **3 seconds**...`
                        )
                    )
            ],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        });

        setTimeout(async () => {
            await Ticket.updateOne({ channelId: message.channel.id }, { $set: { deletedBy: message.author.id } });
            await message.channel.delete(`Ticket deleted by ${message.author.tag}`).catch(console.error);
        }, 3000);

    } catch (error) {
        console.error('!delete error:', error);
        await message.reply({ content: '❌ An error occurred while deleting the ticket.', allowedMentions: { parse: [] } }).catch(() => null);
    }
}

