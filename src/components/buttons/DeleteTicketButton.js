const Button = require('../../structures/Button');
const { PermissionFlagsBits, ContainerBuilder, MessageFlags } = require('discord.js');


module.exports = new Button({
    customId: 'ticket_delete'
});

module.exports.run = async (client, interaction) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = interaction?.guildId ? await GuildSettings.getOrCreate(interaction.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

        try {
            // Staff-only
            const ALLOWED_ROLES = config.staffRoles || [];
            const isStaff = interaction.member.roles.cache.some(role => ALLOWED_ROLES.includes(role.id))
                || interaction.member.permissions.has(PermissionFlagsBits.Administrator);

            if (!isStaff) {
                return interaction.reply({ content: '⛔ Only staff members can delete tickets.', ephemeral: true });
            }

            // Warn once before deleting
            await interaction.reply({
                components: [
                    new ContainerBuilder()
                        .setAccentColor(0x2b2d31)
                        .addTextDisplayComponents((td) =>
                            td.setContent(
                                `Deleting ticket...\n` +
                                `> This channel will be permanently deleted by ${interaction.user}.\n` +
                                `\n` +
                                `Deletion in **3 seconds**...`
                            )
                        )
                ],
                flags: MessageFlags.IsComponentsV2,
                allowedMentions: { parse: [] }
            });

            // Wait 3 seconds so the message is visible, then delete the channel.
            // The channelDelete.js event will fire automatically and clean up MongoDB.
            setTimeout(async () => {
                const Ticket = require('../../database/models/Ticket');
                await Ticket.updateOne({ channelId: interaction.channel.id }, { $set: { deletedBy: interaction.user.id } });
                await interaction.channel.delete(`Ticket deleted by ${interaction.user.tag}`).catch(console.error);
            }, 3000);

        } catch (error) {
            console.error('DeleteTicketButton error:', error);
            const method = interaction.deferred ? 'editReply' : 'reply';
            await interaction[method]({ content: '❌ An error occurred while deleting the ticket.', ephemeral: true }).catch(() => null);
        }
    }

