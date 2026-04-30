const SlashCommand = require('../../../structures/SlashCommand');
const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, MessageFlags } = require('discord.js');
const Ticket = require('../../../database/models/Ticket');


module.exports = new SlashCommand({
    data: new SlashCommandBuilder()
        .setName('delete')
        .setDescription('Delete the current ticket channel permanently')
});

module.exports.run = async (client, interaction) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = interaction?.guildId ? await GuildSettings.getOrCreate(interaction.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

        try {
            const isStaff = interaction.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id))
                || interaction.member.permissions.has(PermissionFlagsBits.Administrator);
            if (!isStaff) return interaction.reply({ content: '⛔ فقط الفريق يمكنهم استخدام هذا الأمر.', ephemeral: true });

            const ticket = await Ticket.findOne({ channelId: interaction.channel.id });
            if (!ticket) return interaction.reply({ content: '❌ هذا الأمر يعمل فقط داخل قنوات التذاكر.', ephemeral: true });

            await interaction.reply({
                components: [
                    new ContainerBuilder()
                        .setAccentColor(0x2b2d31)
                        .addTextDisplayComponents((td) =>
                            td.setContent(
                                `جاري حذف التذكرة\n` +
                                `> سيتم حذف هذه القناة نهائياً بواسطة ${interaction.user}.\n` +
                                `\n` +
                                `سيتم الحذف بعد **3 ثواني**...`
                            )
                        )
                ],
                flags: MessageFlags.IsComponentsV2,
                allowedMentions: { parse: [] }
            });

            setTimeout(async () => {
                await Ticket.updateOne({ channelId: interaction.channel.id }, { $set: { deletedBy: interaction.user.id } });
                await interaction.channel.delete(`Ticket deleted by ${interaction.user.tag}`).catch(console.error);
            }, 3000);

        } catch (error) {
            console.error('/delete error:', error);
            const method = interaction.deferred || interaction.replied ? 'editReply' : 'reply';
            await interaction[method]({ content: '❌ حدث خطأ أثناء الحذف.', ephemeral: true }).catch(() => null);
        }
    }

