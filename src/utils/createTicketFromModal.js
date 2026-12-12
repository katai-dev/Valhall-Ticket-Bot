const {
    ChannelType,
    PermissionFlagsBits,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    MessageFlags,
    ActionRowBuilder
} = require('discord.js');
const Ticket = require('../database/models/Ticket');
const Counter = require('../database/models/Counter');
const { sendLog } = require('./ticketLogger');

const CATEGORY_LABELS = {
    order:    'Order',
    support:  'Support',
    contact:  'Contact',
    complaint: 'Complaint'
};

/**
 * Creates a ticket after the user submits the intake modal (or directly for no-modal categories).
 * - categoryRoles[category]: gets ViewChannel access + mentioned on open
 * - ticketsManagerRole:      gets ViewChannel access, NOT mentioned
 * - staffRoles:              staff who can claim/close (ViewChannel access, NOT mentioned)
 */
async function createTicketFromModal(client, interaction, categoryType, subject, description, integration = null) {
    // ── Ticket Settings from DB ───────────────────────────────────────
    if (!client?.db) {
    throw new Error('[TicketSystem] client.db is not initialized.');}
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = interaction?.guildId ? await GuildSettings.getOrCreate(interaction.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    // Block duplicate open ticket in same category
    const existing = await Ticket.findOne(integration?.websiteOrderId ? {
        websiteOrderId: integration.websiteOrderId
    } : {
        userId: interaction.user.id,
        category: categoryType,
        status: 'open'
    });
    if (existing) {
        if (integration) return existing.toObject();
        return interaction.editReply({
            content: `You already have an open ticket in this category: <#${existing.channelId}>`
        });
    }

    const parentId = config.categories?.[categoryType];
    if (!parentId || parentId === 'CATEGORY_ID') {
        return interaction.editReply({ content: '❌ This category has not been configured by the admins.' });
    }

    try {
        const categoryCount = await Counter.nextCount(interaction.guild.id, categoryType);
        const globalNumber = await Counter.nextCount(interaction.guild.id, 'global');
        const ticketName = `ticket-${globalNumber}`;

        // ── Build permission overwrites ──────────────────────────────────────
        const permOverwrites = [
            { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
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
            topic: integration?.websiteOrderId ? `website-order:${integration.websiteOrderId}` : undefined,
            permissionOverwrites: permOverwrites
        });

        // Category-specific role: access + pinged
        const categoryRoleId = config.categoryRoles?.[categoryType];
        if (categoryRoleId && categoryRoleId !== 'ROLE_ID_HERE') {
            await channel.permissionOverwrites.edit(categoryRoleId, {
                ViewChannel: true, SendMessages: true, ReadMessageHistory: true
            }).catch(() => null);
        }

        // Tickets Manager role: access only, no ping
        const managerRoleId = config.ticketsManagerRole;
        if (managerRoleId && managerRoleId !== 'ROLE_ID_HERE') {
            await channel.permissionOverwrites.edit(managerRoleId, {
                ViewChannel: true, SendMessages: true, ReadMessageHistory: true
            }).catch(() => null);
        }

        // // General staff roles: access only, no ping
        // for (const roleId of ALLOWED_ROLES) {
        //     if (roleId && roleId !== 'ROLE_ID_HERE') {
        //         await channel.permissionOverwrites.edit(roleId, {
        //             ViewChannel: true, SendMessages: true, ReadMessageHistory: true
        //         }).catch(() => null);
        //     }
        // }

        // Save to DB
        const ticket = await Ticket.create({
            ticketNumber: globalNumber,
            userId: interaction.user.id,
            guildId: interaction.guild.id,
            ...(integration ? { websiteOrderId: integration.websiteOrderId, websiteUserId: integration.websiteUserId } : {}),
            channelId: channel.id,
            channelUrl: `https://discord.com/channels/${interaction.guild.id}/${channel.id}`,
            category: categoryType,
            subject,
            description,
            status: 'open'
        });

        await sendLog(client, interaction.guild, 'OPEN', {
            ticketNumber: globalNumber,
            user: interaction.user,
            channel,
            category: categoryType
        });

        // ── Welcome message ────────────────────────────────────────────────────
        const pingMention = (categoryRoleId && categoryRoleId !== 'ROLE_ID_HERE')
            ? `<@&${categoryRoleId}>` : '';

        const ticketNum = `#${String(globalNumber).padStart(4, '0')}`;
        const categoryLabel = CATEGORY_LABELS[categoryType] || categoryType;

        const container = new ContainerBuilder()
            .setAccentColor(0x2b2d31)
            .addTextDisplayComponents(text => text.setContent(
                `## 🎫 Welcome to Ticket ${ticketNum}\n` +
                `Hey ${interaction.user} 👋 — **Thanks for reaching out!**\n` +
                `Our support team will be with you as soon as possible.\n\n` +
                `**Category:** ${categoryLabel}\n` +
                (subject ? `**Subject:** ${subject}\n\n` : '') +
                (description ? `**Details:** ${description}\n\n` : '') +
                `> **Please wait and do not mention the staff. Thank you for your patience.**\n` +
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

        const allowedRoles = (categoryRoleId && categoryRoleId !== 'ROLE_ID_HERE')
            ? [categoryRoleId] : [];

        await channel.send({
            components: [container],
            allowedMentions: { users: [interaction.user.id], roles: allowedRoles },
            flags: MessageFlags.IsComponentsV2
        });

        if (!integration) await interaction.editReply({ content: `✅ Ticket created successfully! Jump in here: <#${channel.id}>` });

        // DM user
        try {
            await interaction.user.send(
                `👋 Hey there!\n✅ Your ticket has been opened in the **${categoryLabel}** category.\nTicket link: \n<#${channel.id}>`
            );
        } catch { /* Ignore DM error */ }

        return ticket.toObject();

    } catch (error) {
        console.error('createTicketFromModal error:', error);
        if (integration) throw error;
        await interaction.editReply({ content: '❌ An error occurred while opening the ticket.' });
    }
}

async function createOrderTicket(client, input) {
    const guild = await client.guilds.fetch(input.guildId);
    const user = await client.users.fetch(input.discordUserId);
    const interaction = {
        guild,
        guildId: guild.id,
        user,
        deferReply: async () => {},
        editReply: async () => {}
    };
    return createTicketFromModal(client, interaction, 'order', input.subject, input.description, {
        websiteOrderId: input.orderNo,
        websiteUserId: input.websiteUserId
    });
}

module.exports = { createTicketFromModal, createOrderTicket };
