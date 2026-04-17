const {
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
    name: 'close',
    description: 'Close (archive) the current ticket',
    aliases: ['ticketclose', 'closeticket', 'اغلاق', 'close'],
    async execute(client, message, args) {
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

        const archivingCard = new ContainerBuilder()
            .setAccentColor(0x2b2d31)
            .addTextDisplayComponents((td) =>
                td.setContent(
                    `### Closing\n` +
                    `سيتم اغلاق التذكرة بعد **5 ثواني**...\n` +
                    `> **السبب:** ${reason}`
                )
            );

        await message.reply({
            components: [archivingCard],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        });

        setTimeout(async () => {
            targetChannel.permissionOverwrites.edit(savedTicket.userId, {
                ViewChannel: null,
                SendMessages: null,
                ReadMessageHistory: null
            }).catch(e => console.error('[Close] perm edit error:', e));

            const newName = `closed-${targetChannel.name.replace(/^(claimed-by-|ticket-)/, '')}`;
            try {
                if (config.categories.closed && config.categories.closed !== 'CATEGORY_ID_HERE') {
                    targetChannel.edit({
                        name: newName,
                        parent: config.categories.closed
                    }).catch(e => console.error('[Close] edit error:', e));
                } else {
                    targetChannel.setName(newName).catch(e => console.error('[Close] rename error:', e));
                }
            } catch (e) {
                console.error('[Close] move error:', e);
            }

            await Ticket.updateOne(
                { channelId: targetChannel.id },
                { status: 'closed', closedAt: new Date() }
            ).catch(e => console.error('[Close] DB update error:', e));

            await sendLog(targetGuild, 'CLOSE', {
                ticketNumber: savedTicket.ticketNumber,
                user: closedBy,
                channel: targetChannel,
                category: savedTicket.category
            }).catch(e => console.error('[Close] sendLog error:', e));

            try {
                const archivedCard = new ContainerBuilder()
                    .setAccentColor(0x2b2d31)
                    .addTextDisplayComponents((td) =>
                        td.setContent(
                            `Ticket Closed By : <@${closedBy.id}>\n` +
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

            client.closeLocks.delete(targetChannel.id);
        }, 5000);
    }
};
