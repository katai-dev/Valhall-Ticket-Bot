const {
    SlashCommandBuilder,
    ContainerBuilder,
    SectionBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags,
    PermissionFlagsBits
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup')
        .setDescription('Set up the ticket panel (Container V2).')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
    async execute(interaction) {
        // Create the container equivalent of an embed
        const ticketContainer = new ContainerBuilder()
            .setAccentColor(0x2b2d31) // Left color accent like embeds
            .addTextDisplayComponents((textDisplay) =>
                textDisplay.setContent('### 🎫 نظام التذاكر - Ticket System\nالرجاء اختيار القسم المناسب لفتح تذكرة من الأزرار بالأسفل:')
            )
            .addSectionComponents((section) => section
                .addTextDisplayComponents((td) => td.setContent('❓ **Help & Support** - شرح ومساعدة'))
                .setButtonAccessory((button) => button.setCustomId('ticket_help').setLabel('مساعدة').setStyle(ButtonStyle.Primary))
            )
            .addSectionComponents((section) => section
                .addTextDisplayComponents((td) => td.setContent('👑 **Contact Administration** - تواصل مع الادارة'))
                .setButtonAccessory((button) => button.setCustomId('ticket_admin').setLabel('الإدارة').setStyle(ButtonStyle.Success))
            )
            .addSectionComponents((section) => section
                .addTextDisplayComponents((td) => td.setContent('✅ **Verify** - التحقق والتوثيق'))
                .setButtonAccessory((button) => button.setCustomId('ticket_orders').setLabel('Verify').setStyle(ButtonStyle.Secondary))
            )
            .addSectionComponents((section) => section
                .addTextDisplayComponents((td) => td.setContent('📧 **Complaint** - شكوي'))
                .setButtonAccessory((button) => button.setCustomId('ticket_complaint').setLabel('شكوى').setStyle(ButtonStyle.Danger))
            )
            .addSectionComponents((section) => section
                .addTextDisplayComponents((td) => td.setContent('🛡️ **Staff Complaint** - شكوي اداري'))
                .setButtonAccessory((button) => button.setCustomId('ticket_staff_complaint').setLabel('شكوى إداري').setStyle(ButtonStyle.Danger))
            );

        // Send the container replacing traditional embeds
        await interaction.reply({
            components: [ticketContainer],
            flags: MessageFlags.IsComponentsV2
        });
    },
};
