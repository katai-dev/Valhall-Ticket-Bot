const SlashCommand = require('../../../structures/SlashCommand');
const {
    SlashCommandBuilder,
    ContainerBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags
} = require('discord.js');
const { createTicketFromModal } = require('../../../utils/createTicketFromModal');

module.exports = new SlashCommand({
    data: new SlashCommandBuilder()
        .setName('userhelp')
        .setDescription('Sends a help message with a button to open a ticket directly (a target user can be specified)')
        .addUserOption(option =>
            option.setName('target')
                .setDescription('The user this support message is directed to (only they can press the button)')
                .setRequired(false)
        )
});

module.exports.run = async (client, interaction) => {
        try {
            console.log("userhelpcmd")
            // const targetUser = interaction.options.getUser('target');
            // const greeting = targetUser ? `Hey ${targetUser} 👋` : `Hey there 👋`;

            // const content = `### <:Help:1498581396556611634> Support & Help\n\n` +
            //     `${greeting}\n\n` +
            //     `If you're having trouble understanding the app or how to study, you can open a ticket here and we'll walk you through everything clearly.\n\n` +
            //     `🎥 **Tutorial Video:**\n` +
            //     `https://cdn.discordapp.com/attachments/1489595699749191902/1489596063290626240/ScreenRecording_04-03-2026_14-01-19_1.mov\n\n` +
            //     `---\n` +
            //     `> ☕ **Study & Chill** — Study & relaxation community 🌸\n` +
            //     `> <t:${Math.floor(Date.now() / 1000)}:f> (<t:${Math.floor(Date.now() / 1000)}:R>)`;

            // const ticketContainer = new ContainerBuilder()
            //     .setAccentColor(0x5865F2) // Blurple - Calm modern color
            //     .addTextDisplayComponents(textDisplay =>
            //         textDisplay.setContent(content)
            //     )
            //     .addSectionComponents(section => section
            //         .addTextDisplayComponents(textDisplay => textDisplay.setContent('** **'))
            //         .setButtonAccessory(button =>
            //             button.setCustomId('user_help_ticket_open_slash')
            //                 .setLabel('🎫 Open Ticket')
            //                 .setStyle(ButtonStyle.Primary)
            //         )
            //     );

            // const response = await interaction.reply({
            //     components: [ticketContainer],
            //     flags: MessageFlags.IsComponentsV2,
            //     fetchReply: true
            // });

            // // Restrict Interaction: InteractionCollector / ButtonInteraction check
            // const filter = (i) => i.customId === 'user_help_ticket_open_slash';
            // const collector = response.createMessageComponentCollector({ filter, time: 3600000 }); // 1 hour

            // collector.on('collect', async (btnInteraction) => {
            //     // Permission Logic: If a target user is defined, restrict button to that user
            //     if (targetUser && btnInteraction.user.id !== targetUser.id) {
            //         return btnInteraction.reply({ content: '❌ This button is not available to you.', ephemeral: true });
            //     }

            //     // Show loading state & disable the button
            //     const disabledContainer = new ContainerBuilder()
            //         .setAccentColor(0x5865F2)
            //         .addTextDisplayComponents(textDisplay =>
            //             textDisplay.setContent(content)
            //         )
            //         .addSectionComponents(section => section
            //             .addTextDisplayComponents(textDisplay => textDisplay.setContent('** **'))
            //             .setButtonAccessory(button =>
            //                 button.setCustomId('user_help_ticket_open_slash')
            //                     .setLabel('opened')
            //                     .setStyle(ButtonStyle.Secondary)
            //                     .setDisabled(true)
            //             )
            //         );

            //     await interaction.editReply({
            //         components: [disabledContainer],
            //         flags: MessageFlags.IsComponentsV2
            //     }).catch(() => null);

            //     // Call existing ticket function to create the ticket immediately
            //     await createTicketFromModal(btnInteraction, 'support', 'Help Request (User Help)', null);
            // });

            // collector.on('end', async () => {
            //     // Disable button when collector ends
            //     const endedContainer = new ContainerBuilder()
            //         .setAccentColor(0x2b2d31) // Darker color
            //         .addTextDisplayComponents(textDisplay =>
            //             textDisplay.setContent(content)
            //         )
            //         .addSectionComponents(section => section
            //             .addTextDisplayComponents(textDisplay => textDisplay.setContent('** **'))
            //             .setButtonAccessory(button =>
            //                 button.setCustomId('user_help_ticket_open_slash')
            //                     .setLabel('opened')
            //                     .setStyle(ButtonStyle.Secondary)
            //                     .setDisabled(true)
            //             )
            //         );
            //     await interaction.editReply({
            //         components: [endedContainer],
            //         flags: MessageFlags.IsComponentsV2
            //     }).catch(() => null);
            // });

        } catch (error) {
            console.error("❌ Error in slash userhelp command:", error);
        }
    }

