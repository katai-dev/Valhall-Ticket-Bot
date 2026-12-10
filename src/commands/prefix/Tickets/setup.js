const MessageCommand = require('../../../structures/MessageCommand');
const {
    ContainerBuilder,
    ButtonStyle,
    MessageFlags,
    PermissionFlagsBits
} = require('discord.js');

module.exports = new MessageCommand({
    name: 'setup',
    description: 'Set up the ticket panel (Container V2).',
    aliases: ['Setup', 'ticketsetup'],
    deleteCommand: true,
});

module.exports.run = async (client, message, args) => {
    try {
        const channel = message.channel;
        // Permission check: only administrators can run setup
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply({ content: '⛔ You do not have permission to use this command.', ephemeral: true });
        }

        // Embed-like gray card using Components V2 (ContainerBuilder)
        const ticketContainer = new ContainerBuilder()
            .setAccentColor(0x2b2d31)
            .addTextDisplayComponents((textDisplay) =>
                textDisplay.setContent('### 🎫 **Support Center**')
            )
            .addSectionComponents((section) => section
                .addTextDisplayComponents((td) => td.setContent('📦 **Order** — Place an order'))
                .setButtonAccessory((button) => button.setCustomId('ticket_order').setLabel('Order').setStyle(ButtonStyle.Primary))
            )
            .addSectionComponents((section) => section
                .addTextDisplayComponents((td) => td.setContent('🛠️ **Support** — Get help or technical support'))
                .setButtonAccessory((button) => button.setCustomId('ticket_support').setLabel('Support').setStyle(ButtonStyle.Secondary))
            )
            .addSectionComponents((section) => section
                .addTextDisplayComponents((td) => td.setContent('💬 **Contact Staff** — Reach out to the team'))
                .setButtonAccessory((button) => button.setCustomId('ticket_contact').setLabel('Contact').setStyle(ButtonStyle.Success))
            )
            .addSectionComponents((section) => section
                .addTextDisplayComponents((td) => td.setContent('❗ **Complaint** — Submit a complaint'))
                .setButtonAccessory((button) => button.setCustomId('ticket_complaint').setLabel('Complaint').setStyle(ButtonStyle.Danger))
            );

        // Send the container replacing traditional embeds
        await channel.send({
            components: [ticketContainer],
            flags: MessageFlags.IsComponentsV2
        });
    } catch (error) {
        console.error('❌ Error in setup command:', error);
        await message.reply({ content: '❌ An error occurred while running the setup command.' }).catch(() => null);
    }
};
