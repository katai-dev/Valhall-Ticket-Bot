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
    guide: 'الشرح',
    contact: 'التواصل',
    verify: 'التوثيق',
    complaint: 'الشكاوي',
    staffComplaint: 'الشكاوي الادارية'
};

/**
 * Creates a ticket after the user submits the intake modal (or directly for no-modal categories).
 * - categoryRoles[category]: gets ViewChannel access + mentioned on open
 * - ticketsManagerRole: gets ViewChannel access, NOT mentioned
 * - staffRoles: staff who can claim/close (ViewChannel access, NOT mentioned)
 */
async function createTicketFromModal(interaction, categoryType, subject, description) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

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
        const categoryCount = await Counter.nextCount(interaction.guild.id, categoryType);
        const globalNumber = await Counter.nextCount(interaction.guild.id, 'global');
        const ticketName = `ticket-${categoryCount}`;

        // ── Build permission overwrites ────────────────────────────────────────
        const permOverwrites = [
            // Deny everyone by default
            { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
            // Allow the ticket creator
            {
                id: interaction.user.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory
                ]
            }
        ];

        const channel = await interaction.guild.channels.create({
            name: ticketName,
            type: ChannelType.GuildText,
            parent: parentId,
            permissionOverwrites: permOverwrites
        });

        // Category-specific role: access + will be pinged
        const categoryRoleId = config.categoryRoles?.[categoryType];
        if (categoryRoleId && categoryRoleId !== 'ROLE_ID_HERE') {
            await channel.permissionOverwrites.edit(categoryRoleId, {
                ViewChannel: true,
                SendMessages: true,
                ReadMessageHistory: true
            }).catch(() => null);
        }

        // Tickets Manager role: access only, no ping
        const managerRoleId = config.ticketsManagerRole;
        if (managerRoleId && managerRoleId !== 'ROLE_ID_HERE') {
            await channel.permissionOverwrites.edit(managerRoleId, {
                ViewChannel: true,
                SendMessages: true,
                ReadMessageHistory: true
            }).catch(() => null);
        }

        // General staff roles: access only, no ping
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

        // Log
        await sendLog(interaction.guild, 'OPEN', {
            ticketNumber: globalNumber,
            user: interaction.user,
            channel: channel,
            category: categoryType
        });

        // ── Welcome message ────────────────────────────────────────────────────
        // Only the category role is mentioned — manager & staff roles are NOT
        const pingMention = (categoryRoleId && categoryRoleId !== 'ROLE_ID_HERE')
            ? `<@&${categoryRoleId}>`
            : '';

        const ticketNum = `#${String(globalNumber).padStart(4, '0')}`;
        const categoryLabel = CATEGORY_LABELS[categoryType] || categoryType;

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
                (pingMention ? `> ${pingMention}` : '')
            ));

        container.addActionRowComponents(row => row.addComponents(
            new ButtonBuilder()
                .setCustomId('staffButton')
                .setLabel('Claim')
                .setStyle(ButtonStyle.Success)
                .setDisabled(false),
            new ButtonBuilder()
                .setCustomId('ticket_close')
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
        ));

        // allowedMentions: only ping the category role
        const allowedRoles = (categoryRoleId && categoryRoleId !== 'ROLE_ID_HERE')
            ? [categoryRoleId]
            : [];

        await channel.send({
            components: [container],
            allowedMentions: {
                users: [interaction.user.id],
                roles: allowedRoles
            },
            flags: MessageFlags.IsComponentsV2
        });

        await interaction.editReply({ content: `✅ تم انشاء التذكرة بنجاح! انتقل إليها من هنا: <#${channel.id}>` });

        // Send DM
        try {
            await interaction.user.send(`👋 مرحباً!\n✅ تم فتح تذكرتك بنجاح في قسم **${categoryLabel}**.\nرابط التذكرة: <#${channel.id}>`);
        } catch (dmError) {
            // Ignore DM error
        }

    } catch (error) {
        console.error('createTicketFromModal error:', error);
        await interaction.editReply({ content: '❌ حدث خطأ أثناء فتح التذكرة.' });
    }
}

module.exports = { createTicketFromModal };