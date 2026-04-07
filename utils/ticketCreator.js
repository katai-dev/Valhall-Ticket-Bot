const { ChannelType, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const Ticket = require('../models/Ticket');
const Counter = require('../models/Counter');
const config = require('../config.json');
const { sendLog } = require('./ticketLogger');

async function handleTicketOpen(interaction) {
    const { customId } = interaction;
    await interaction.deferReply({ ephemeral: true });

    const categoryMap = {
        'ticket_help': 'help',
        'ticket_admin': 'admin',
        'ticket_orders': 'orders',
        'ticket_complaint': 'complaint',
        'ticket_staff_complaint': 'staff_complaint'
    };

    const categoryType = categoryMap[customId];
    if (!categoryType) return interaction.editReply({ content: 'Invalid category.' });

    // Block if user already has an open ticket in this category
    const existingTicket = await Ticket.findOne({ userId: interaction.user.id, category: categoryType, status: 'open' });
    if (existingTicket) {
        return interaction.editReply({ content: `أنت بالفعل تمتلك تذكرة مفتوحة في هذا القسم: <#${existingTicket.channelId}>` });
    }

    const parentId = config.categories[categoryType];
    if (!parentId || parentId === 'CATEGORY_ID_HERE') {
        return interaction.editReply({ content: 'This category is not configured properly by administrators.' });
    }

    try {
        // Increment per-category counter (for channel name e.g. ticket-5)
        const categoryCount = await Counter.nextCount(categoryType);
        // Increment global counter (for log display e.g. #0007)
        const globalNumber = await Counter.nextCount('global');

        const ticketName = `ticket-${categoryCount}`;

        const channel = await interaction.guild.channels.create({
            name: ticketName,
            type: ChannelType.GuildText,
            parent: parentId,
            permissionOverwrites: [
                {
                    id: interaction.guild.id,
                    deny: [PermissionFlagsBits.ViewChannel],
                },
                {
                    id: interaction.user.id,
                    allow: [
                        PermissionFlagsBits.ViewChannel,
                        PermissionFlagsBits.SendMessages,
                        PermissionFlagsBits.ReadMessageHistory
                    ],
                },
            ]
        });

        // Give staff roles access
        if (Array.isArray(config.staffRoles)) {
            for (const roleId of config.staffRoles) {
                if (roleId && roleId !== 'ROLE_ID_HERE') {
                    await channel.permissionOverwrites.edit(roleId, {
                        ViewChannel: true,
                        SendMessages: true,
                        ReadMessageHistory: true
                    }).catch(() => null);
                }
            }
        }

        // Save to database
        await Ticket.create({
            ticketNumber: globalNumber,
            userId: interaction.user.id,
            channelId: channel.id,
            category: categoryType,
            status: 'open'
        });

        // Log: OPEN
        await sendLog(interaction.guild, 'OPEN', {
            ticketNumber: globalNumber,
            user: interaction.user,
            channel: channel,
            category: categoryType
        });

        // --- Welcome message sent directly here so we have access to interaction.user ---
        // This replaces TicketEvent.js (channelCreate) which had no easy access to the creator.
        const staffMentions = (config.staffRoles || [])
            .filter(id => id && id !== 'ROLE_ID_HERE')
            .map(id => `<@&${id}>`)
            .join(' ');

        const welcomeMessage =
            `مرحباً ${interaction.user} 👋 ${staffMentions}\n\n` +
            `**شكراً لتواصلك معنا!**\n` +
            `تم إنشاء تذكرتك بنجاح وفريق الدعم سيكون معك في أقرب وقت ممكن.\n\n` +
            `**قبل أن نبدأ:**\n` +
            `• اشرح مشكلتك بوضوح وتفصيل\n` +
            `• أرفق أي صور أو معلومات إضافية قد تساعدنا\n` +
            `• سنرد عليك في أسرع وقت ممكن\n\n` +
            `── ── ── ── ── ── ── ──\n` +
            `⏰ وقت الاستجابة المتوقع: 5-15 دقيقة\n` +
            `📋 حالة التذكرة: 🟡 قيد الانتظار`;

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setLabel('استلام التذكرة (Claim)')
                .setCustomId('staffButton')
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setLabel('إغلاق التذكرة (Close)')
                .setCustomId('ticket_close')
                .setStyle(ButtonStyle.Danger),
        );

        await channel.send({ content: welcomeMessage, components: [row] });
        // --- End welcome message ---

        await interaction.editReply({ content: `✅ تم فتح التذكرة بنجاح: <#${channel.id}>` });

    } catch (error) {
        console.error('Error creating ticket:', error);
        await interaction.editReply({ content: '❌ حدث خطأ أثناء فتح التذكرة.' });
    }
}

module.exports = { handleTicketOpen };
