const SelectMenu = require('../../structures/SelectMenu');
const { ChannelType, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, MessageFlags } = require('discord.js');
const Ticket = require('../../database/models/Ticket');
const Counter = require('../../database/models/Counter');
const { sendLog } = require('../../utils/ticketLogger');

const CATEGORY_LABELS = {
    order:    'Order',
    support:  'Support',
    contact:  'Contact',
    complaint: 'Complaint'
};

module.exports = new SelectMenu({
    customId: /^new_ticket_category_/,
    authorOnly: true,
    run: async (client, interaction) => {
        // ── Ticket Settings from DB ───────────────────────────────────────
        const GuildSettings = client.db.model('GuildSettings');
        const _guildSettings = interaction?.guildId ? await GuildSettings.getOrCreate(interaction.guildId) : null;
        const config = _guildSettings?.modules?.get('tickets') ?? {};
        const ALLOWED_ROLES = config.staffRoles ?? [];
        // ─────────────────────────────────────────────────────────────────

        await interaction.deferReply({ ephemeral: true });

        const targetUserId = interaction.customId.replace('new_ticket_category_', '');
        const targetUser = await client.users.fetch(targetUserId).catch(() => null);
        const categoryType = interaction.values[0];
        const subject = 'Ticket opened by staff';

        if (!targetUser) {
            return interaction.editReply({ content: '❌ Could not find the user.' });
        }

        const parentId = config.categories[categoryType];
        if (!parentId || parentId === 'CATEGORY_ID') {
            return interaction.editReply({ content: '❌ This category has not been configured in `config`.' });
        }

        try {
            const globalNumber = await Counter.nextCount(interaction.guild.id, 'global');

            const channel = await interaction.guild.channels.create({
                name: `ticket-${globalNumber}`,
                type: ChannelType.GuildText,
                parent: parentId,
                permissionOverwrites: [
                    { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
                    {
                        id: targetUser.id,
                        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
                    }
                ]
            });

            // Permissions
            const categoryRoleId = config.categoryRoles?.[categoryType];
            if (categoryRoleId && categoryRoleId !== 'ROLE_ID_HERE') {
                await channel.permissionOverwrites.edit(categoryRoleId, {
                    ViewChannel: true, SendMessages: true, ReadMessageHistory: true
                }).catch(() => null);
            }

            const managerRoleId = config.ticketsManagerRole;
            if (managerRoleId && managerRoleId !== 'ROLE_ID_HERE') {
                await channel.permissionOverwrites.edit(managerRoleId, {
                    ViewChannel: true, SendMessages: true, ReadMessageHistory: true
                }).catch(() => null);
            }

            // for (const roleId of ALLOWED_ROLES) {
            //     if (roleId && roleId !== 'ROLE_ID_HERE') {
            //         await channel.permissionOverwrites.edit(roleId, {
            //             ViewChannel: true, SendMessages: true, ReadMessageHistory: true
            //         }).catch(() => null);
            //     }
            // }

            const pingMention = (categoryRoleId && categoryRoleId !== 'ROLE_ID_HERE') ? `<@&${categoryRoleId}>` : '';

            await Ticket.create({
                ticketNumber: globalNumber,
                userId: targetUser.id,
                channelId: channel.id,
                category: categoryType,
                subject: subject,
                status: 'open'
            });

            await sendLog(client, interaction.guild, 'OPEN', {
                ticketNumber: globalNumber,
                user: targetUser,
                channel,
                category: categoryType
            });

            const ticketNum = `#${String(globalNumber).padStart(4, '0')}`;
            const categoryLabel = CATEGORY_LABELS[categoryType] || categoryType;

            const welcomeCard = new ContainerBuilder()
                .setAccentColor(0x2b2d31)
                .addTextDisplayComponents((td) =>
                    td.setContent(
                        `## 🎫 Welcome to Ticket ${ticketNum}\n` +
                        `Hey ${targetUser} 👋 — **Thanks for reaching out!**\n` +
                        `Our support team will be with you as soon as possible.\n\n` +
                        `**Category:** ${categoryLabel}\n\n` +
                        `**Subject:** ${subject}\n\n` +
                        `> **Please wait and do not mention the staff. Thank you for your patience.**\n` +
                        (pingMention ? `> ${pingMention}` : '')
                    )
                );

            welcomeCard.addActionRowComponents(row => row.addComponents(
                new ButtonBuilder()
                    .setLabel('Claim')
                    .setCustomId('staffButton')
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setLabel('Close')
                    .setCustomId('ticket_close')
                    .setStyle(ButtonStyle.Danger)
            ));

            await channel.send({
                components: [welcomeCard],
                allowedMentions: {
                    users: [targetUser.id],
                    roles: (categoryRoleId && categoryRoleId !== 'ROLE_ID_HERE') ? [categoryRoleId] : []
                },
                flags: MessageFlags.IsComponentsV2
            });

            await interaction.editReply({ content: `✅ Ticket created successfully: <#${channel.id}>` });

            // DM user
            try {
                await targetUser.send(`👋 Hey!\n✅ A ticket has been opened for you by staff in the **${categoryLabel}** category.\nTicket link: \n<#${channel.id}>`);
            } catch (e) { }

        } catch (e) {
            console.error('New Ticket Select error:', e);
            await interaction.editReply({ content: '❌ An error occurred while opening the ticket.' });
        }
    }
});
