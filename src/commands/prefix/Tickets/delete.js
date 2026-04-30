const MessageCommand = require('../../../structures/MessageCommand');
const { ContainerBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');


module.exports = new MessageCommand({
    name: 'delete',
    description: 'Delete the current ticket channel permanently',
    aliases: ['del', 'deleteticket', 'Delete', 'Del']
});

module.exports.run = async (client, message, args) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = interaction?.guildId ? await GuildSettings.getOrCreate(interaction.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

        try {
            const isStaff = message.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id))
                || message.member.permissions.has(PermissionFlagsBits.Administrator);
            if (!isStaff) return message.reply({ content: '⛔ فقط الفريق يمكنهم استخدام هذا الأمر.', ephemeral: true });

            // Ensure this is a ticket (optional, but good practice since deletion is permanent)
            const Ticket = require('../../../database/models/Ticket');
            const ticket = await Ticket.findOne({ channelId: message.channel.id });
            if (!ticket) return message.reply({ content: '❌ هذا الأمر يعمل فقط داخل قنوات التذاكر.', ephemeral: true });

            await message.reply({
                components: [
                    new ContainerBuilder()
                        .setAccentColor(0x2b2d31)
                        .addTextDisplayComponents((td) =>
                            td.setContent(
                                `جاري حذف التذكرة\n` +
                                `> سيتم حذف هذه القناة نهائياً بواسطة ${message.author}.\n` +
                                `\n` +
                                `سيتم الحذف بعد **3 ثواني**...`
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
            await message.reply({ content: '❌ حدث خطأ أثناء الحذف.', allowedMentions: { parse: [] } }).catch(() => null);
        }
    }

