const SelectMenu = require('../../structures/SelectMenu');
const { ChannelType, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, MessageFlags } = require('discord.js');
const Ticket = require('../../database/models/Ticket');
const Counter = require('../../database/models/Counter');
const { sendLog } = require('../../utils/ticketLogger');

const CATEGORY_LABELS = {
    guide: 'الشرح',
    contact: 'التواصل',
    verify: 'التوثيق',
    complaint: 'الشكاوي',
    staffComplaint: 'الشكاوي الادارية'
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
        const subject = 'تذكرة مفتوحة بواسطة الفريق';

        if (!targetUser) {
            return interaction.editReply({ content: '❌ تعذر العثور على المستخدم.' });
        }

        const parentId = config.categories[categoryType];
        if (!parentId || parentId === 'CATEGORY_ID') {
            return interaction.editReply({ content: '❌ هذا القسم غير مُهيأ في `config`.' });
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
                        `## 🎫 مرحباً بك في التذكرة ${ticketNum}\n` +
                        `مرحباً ${targetUser} 👋 — **شكراً لتواصلك معنا!**\n` +
                        `فريق الدعم سيكون معك في أقرب وقت ممكن.\n\n` +
                        `**القسم:** ${categoryLabel}\n\n` +
                        `**الموضوع:** ${subject}\n\n` +
                        `> **الرجاء الانتظار وعدم عمل منشن للإدارة، شكراً لصبرك.**\n` +
                        (pingMention ? `> ${pingMention}` : '')
                    )
                );

            welcomeCard.addActionRowComponents(row => row.addComponents(
                new ButtonBuilder()
                    .setLabel('استلام (Claim)')
                    .setCustomId('staffButton')
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setLabel('إغلاق (Close)')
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

            // Update interaction message
            await interaction.message.delete().catch(() => { });
            await interaction.editReply({ content: `✅ تم إنشاء التذكرة بنجاح: <#${channel.id}>` });

            // DM user
            try {
                await targetUser.send(`👋 مرحباً!\n✅ تم فتح تذكرة لك بواسطة الفريق في قسم **${categoryLabel}**.\nرابط التذكرة: \n<#${channel.id}>`);
            } catch (e) { }

        } catch (e) {
            console.error('New Ticket Select error:', e);
            await interaction.editReply({ content: '❌ حدث خطأ أثناء فتح التذكرة.' });
        }
    }
});
