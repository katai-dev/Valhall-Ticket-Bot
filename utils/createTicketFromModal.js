const {
    ChannelType,
    PermissionFlagsBits,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    SeparatorBuilder,
    SectionBuilder,
    MessageFlags,
    ActionRowBuilder
} = require('discord.js');
const Ticket = require('../models/Ticket');
const Counter = require('../models/Counter');
const config = require('../config');
const { sendLog } = require('./ticketLogger');

const CATEGORY_LABELS = {
    help: 'المساعدة',
    admin: 'التواصل',
    orders: 'التوثيق',
    complaint: 'الشكاوي',
    staff_complaint: 'الشكاوي الادارية'
};

/**
 * Creates a ticket after the user submits the intake modal.
 * interaction = ModalSubmitInteraction
 */
async function createTicketFromModal(interaction, categoryType, subject, description) {
    await interaction.deferReply({ ephemeral: true });

    // Block duplicate open ticket in same category
    const existing = await Ticket.findOne({
        userId: interaction.user.id,
        category: categoryType,
        status: 'open'
    });
    if (existing) {
        return interaction.editReply({
            content: `أنت بالفعل تمتلك تذكرة مفتوحة في هذا القسم: <#${existing.channelId}>`
        });
    }

    const parentId = config.categories[categoryType];
    if (!parentId || parentId === 'CATEGORY_ID') {
        return interaction.editReply({ content: '❌ هذا القسم غير مُهيأ من قِبَل الإدارة.' });
    }

    try {
        const categoryCount = await Counter.nextCount(categoryType);
        const globalNumber = await Counter.nextCount('global');
        const ticketName = `ticket-${categoryCount}`;

        const channel = await interaction.guild.channels.create({
            name: ticketName,
            type: ChannelType.GuildText,
            parent: parentId,
            permissionOverwrites: [
                { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
                {
                    id: interaction.user.id,
                    allow: [
                        PermissionFlagsBits.ViewChannel,
                        PermissionFlagsBits.SendMessages,
                        PermissionFlagsBits.ReadMessageHistory
                    ]
                }
            ]
        });

        // Give staff roles access
        for (const roleId of (config.staffRoles || [])) {
            if (roleId && roleId !== 'ROLE_ID_HERE') {
                await channel.permissionOverwrites.edit(roleId, {
                    ViewChannel: true,
                    SendMessages: true,
                    ReadMessageHistory: true
                }).catch(() => null);
            }
        }

        // Save to DB
        await Ticket.create({
            ticketNumber: globalNumber,
            userId: interaction.user.id,
            channelId: channel.id,
            category: categoryType,
            subject: subject,
            description: description,
            status: 'open'
        });

        // Log: OPEN
        await sendLog(interaction.guild, 'OPEN', {
            ticketNumber: globalNumber,
            user: interaction.user,
            channel: channel,
            category: categoryType
        });

        // ── Welcome V2 Container ─────────────────────────────────────
        const staffMentions = (config.staffRoles || [])
            .filter(id => id && id !== 'ROLE_ID_HERE')
            .map(id => `<@&${id}>`)
            .join(' ');

        const ticketNum = `#${String(globalNumber).padStart(4, '0')}`;
        const categoryLabel = CATEGORY_LABELS[categoryType] || categoryType;

        const buildTicketWelcomeContainer = ({ claimDisabled = false } = {}) => {
            const container = new ContainerBuilder()
                .setAccentColor(0x2b2d31)
                .addTextDisplayComponents(text => text.setContent(
                    `## 🎫 مرحباً بك في التذكرة ${ticketNum}\n` +
                    `مرحباً ${interaction.user} 👋 — **شكراً لتواصلك معنا!**\n` +
                    `فريق الدعم سيكون معك في أقرب وقت ممكن.\n\n` +
                    `**القسم:** ${categoryLabel}\n` +
                    (subject ? `**الموضوع:** ${subject}\n\n` : '') +
                    (description ? `**التفاصيل:** ${description}\n\n` : '') +
                    `> **الرجاء الانتظار وعدم عمل منشن للإدارة، شكراً لصبرك.**\n` +
                    `> ${staffMentions}`
                ));


            container.addActionRowComponents(row => row.addComponents(
                new ButtonBuilder()
                    .setCustomId('staffButton')
                    .setLabel('Claim')
                    .setStyle(ButtonStyle.Success)
                    .setDisabled(claimDisabled),
                new ButtonBuilder()
                    .setCustomId('ticket_close')
                    .setLabel('Close')
                    .setStyle(ButtonStyle.Danger)
            ));

            return container;
        };

        const welcomeContainer = buildTicketWelcomeContainer({ claimDisabled: false });

        await channel.send({
            components: [welcomeContainer],
            allowedMentions: {
                users: [interaction.user.id],
                roles: config.staffRoles.filter(id => id && id !== 'ROLE_ID_HERE')
            },
            flags: MessageFlags.IsComponentsV2
        });

        await interaction.editReply({ content: `✅ تم انشاء التذكرة بنجاح! انتقل إليها من هنا: <#${channel.id}>` });

    } catch (error) {
        console.error('createTicketFromModal error:', error);
        await interaction.editReply({ content: '❌ حدث خطأ أثناء فتح التذكرة.' });
    }
}

module.exports = { createTicketFromModal };