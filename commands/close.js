const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ContainerBuilder,
    MessageFlags,
    ButtonStyle,
    ActionRowBuilder,
    ButtonBuilder
} = require('discord.js');
const Ticket = require('../models/Ticket');
const config = require('../config');
const { sendLog } = require('../utils/ticketLogger');

const ALLOWED_ROLES = config.staffRoles || [];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('close')
        .setDescription('Close (archive) the current ticket')
        .addStringOption(opt =>
            opt.setName('reason')
                .setDescription('Reason for closing (optional)')
                .setRequired(false)
                .setMaxLength(300)
        ),
    async execute(interaction) {
        const isStaff = interaction.member.roles.cache.some(r => ALLOWED_ROLES.includes(r.id))
        if (!isStaff) return interaction.reply({ content: '⛔ فقط الفريق يمكنهم إغلاق التذاكر.', ephemeral: true });

        const ticketData = await Ticket.findOne({ channelId: interaction.channel.id, status: 'open' });
        if (!ticketData) return interaction.reply({ content: '❌ هذه التذكرة مغلقة بالفعل أو غير مسجلة.', ephemeral: true });

        // ── Anti-Spam Lock ────────────────────────────────────────────────────────
        interaction.client.closeLocks = interaction.client.closeLocks || new Set();
        if (interaction.client.closeLocks.has(interaction.channel.id)) {
            return interaction.reply({ content: '⏳ التذكرة قيد الإغلاق بالفعل، يرجى الانتظار...', ephemeral: true });
        }
        interaction.client.closeLocks.add(interaction.channel.id);

        const reason = interaction.options.getString('reason') || 'لا يوجد سبب محدد';
        const targetChannel = interaction.channel;
        const targetGuild = interaction.guild;
        const closedBy = interaction.user;
        const savedTicket = ticketData;

        const archivingCard = new ContainerBuilder()
            .setAccentColor(0x2b2d31)
            .addTextDisplayComponents((td) =>
                td.setContent(
                    `### Closing\n` +
                    `سيتم اغلاق التذكرة بعد **5 ثواني**...\n` +
                    `> **السبب:** ${reason}`
                )
            );

        await interaction.reply({
            components: [archivingCard],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        });

        setTimeout(async () => {
            // ── Step 1: Reset user permissions (can fail silently) ────────────────
            targetChannel.permissionOverwrites.edit(savedTicket.userId, {
                ViewChannel: null,
                SendMessages: null,
                ReadMessageHistory: null
            }).catch(e => console.error('[Close] perm edit error:', e));

            // ── Step 2: Rename channel & Move to Closed Category ────────────────────────
            const newName = `closed-${targetChannel.name.replace(/^(claimed-by-|ticket-)/, '')}`;
            if (config.categories.closed && config.categories.closed !== 'CATEGORY_ID_HERE') {
                targetChannel.edit({
                    name: newName,
                    parent: config.categories.closed
                }).catch(e => console.error('[Close] edit error:', e));
            } else {
                targetChannel.setName(newName).catch(e => console.error('[Close] rename error:', e));
            }

            // ── Step 3: Update DB ─────────────────────────────────────────────────
            await Ticket.updateOne(
                { channelId: targetChannel.id },
                { status: 'closed', closedAt: new Date() }
            ).catch(e => console.error('[Close] DB update error:', e));

            // ── Step 4: Send log (can fail silently) ──────────────────────────────
            await sendLog(targetGuild, 'CLOSE', {
                ticketNumber: savedTicket.ticketNumber,
                user: closedBy,
                channel: targetChannel,
                category: savedTicket.category
            }).catch(e => console.error('[Close] sendLog error:', e));

            // ── Step 5: Admin control panel — ALWAYS send this ────────────────────
            try {
                const archivedCard = new ContainerBuilder()
                    .setAccentColor(0x2b2d31)
                    .addTextDisplayComponents((td) =>
                        td.setContent(
                            `Ticket Closed By : ${closedBy}\n` +
                            `\`\`\`Support team ticket controls\`\`\``
                        )
                    );

                const actionRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('ticket_open').setEmoji('🔓').setLabel('Open').setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder().setCustomId('ticket_transcript').setEmoji('📄').setLabel('Transcript').setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder().setCustomId('ticket_delete').setEmoji('⛔').setLabel('Delete').setStyle(ButtonStyle.Secondary)
                );

                await targetChannel.send({
                    components: [archivedCard, actionRow],
                    flags: MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] }
                });
            } catch (e) {
                console.error('[Close] Failed to send admin panel:', e);
            }

            // Release the lock
            interaction.client.closeLocks.delete(targetChannel.id);
        }, 5000);
    }
};
