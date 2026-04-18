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
        // Embed-like gray card using Components V2 (ContainerBuilder)
        // "Horizontal" here is achieved by using Section rows (text + button accessory).
        const ticketContainer = new ContainerBuilder()
            .setAccentColor(0x2b2d31) // Left color accent like embeds
            .addTextDisplayComponents((textDisplay) =>
                textDisplay.setContent('### 🎫 **Support Center - مركز الدعم**')
            )
            .addSectionComponents((section) => section
                .addTextDisplayComponents((td) => td.setContent('<:Help:1492959176719335638> **Help & Guides** - مساعدة وشرح'))
                .setButtonAccessory((button) => button.setCustomId('ticket_guide').setLabel('مساعدة').setStyle(ButtonStyle.Primary))
            )
            .addSectionComponents((section) => section
                .addTextDisplayComponents((td) => td.setContent('<:Contact:1492959175427231906> **Contact Staff** - تواصل مع الادارة'))
                .setButtonAccessory((button) => button.setCustomId('ticket_contact').setLabel('تواصل').setStyle(ButtonStyle.Success))
            )
            .addSectionComponents((section) => section
                .addTextDisplayComponents((td) => td.setContent('<:verify:1492959180292624587> **Verify Girls** - توثيق الطالبات'))
                .setButtonAccessory((button) => button.setCustomId('ticket_verify').setLabel('Verify').setStyle(ButtonStyle.Secondary))
            )
            .addSectionComponents((section) => section
                .addTextDisplayComponents((td) => td.setContent('<:Complaint:1492959174219272212> **Complaint** - شكوي'))
                .setButtonAccessory((button) => button.setCustomId('ticket_complaint').setLabel('شكوى').setStyle(ButtonStyle.Danger))
            )
            .addSectionComponents((section) => section
                .addTextDisplayComponents((td) => td.setContent('<:StaffComplaint:1492959178145140928> **Staff Complaint** - شكوي اداري'))
                .setButtonAccessory((button) => button.setCustomId('ticket_staff_complaint').setLabel('شكوى إداري').setStyle(ButtonStyle.Danger))
            );

        // Send the container replacing traditional embeds
        await interaction.reply({
            components: [ticketContainer],
            flags: MessageFlags.IsComponentsV2
        });
    },
};
