const MessageCommand = require('../../../structures/MessageCommand');
const {
    ContainerBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags
} = require('discord.js');
const { createTicketFromModal } = require('../../../utils/createTicketFromModal');

module.exports = new MessageCommand({
    name: 'userhelp',
    description: 'يفتح رسالة مساعدة مع زر لفتح تذكرة مباشرة للشخص المشار إليه',
    aliases: ['userHelp', 'helpuser', 'مساعدة', 'تيكت', 'ticket', 'userhelp','تكت']
});

module.exports.run = async (client, message, args) => {
        try {
            // Detect if the command message is a reply to another user
            let targetUser = null;
            if (message.reference && message.reference.messageId) {
                try {
                    const referencedMessage = await message.channel.messages.fetch(message.reference.messageId);
                    targetUser = referencedMessage.author;
                } catch (err) {
                    console.error("Could not fetch referenced message:", err);
                }
            }

            const greeting = targetUser ? `${targetUser}أهلا يا  👋` : `أهلا 👋`;

            const content = `### <:Help:1498581396556611634> الدعم والمساعدة\n\n` +
                `${greeting}\n\n` +
                `لو عندك مشكلة في فهم التطبيق أو طريقة المذاكرة، تقدر تفتح تيكت من هنا  \n` +
                `وهيتم الرد عليك وشرح كل حاجة بشكل بسيط وواضح\n\n` +
                `🎥 **فيديو الشرح:**\n` +
                `https://cdn.discordapp.com/attachments/1489595699749191902/1489596063290626240/ScreenRecording_04-03-2026_14-01-19_1.mov\n\n` +
                `---\n` +
                `> ☕ **Study & Chill** — مجتمع الدراسة والراحة 🌸\n` +
                `> 🕒 <t:${Math.floor(Date.now() / 1000)}:f> (<t:${Math.floor(Date.now() / 1000)}:R>)`;

            const ticketContainer = new ContainerBuilder()
                .setAccentColor(0x5865F2) // Blurple - Calm modern color
                .addTextDisplayComponents(textDisplay =>
                    textDisplay.setContent(content)
                )
                .addSectionComponents(section => section
                    .addTextDisplayComponents(textDisplay => textDisplay.setContent('** **'))
                    .setButtonAccessory(button =>
                        button.setCustomId('user_help_ticket_open')
                            .setLabel('🎫 فتح تذكرة')
                            .setStyle(ButtonStyle.Primary)
                    )
                );

            const response = await message.reply({
                components: [ticketContainer],
                flags: MessageFlags.IsComponentsV2
            });

            // Restrict Interaction: InteractionCollector / ButtonInteraction check
            const filter = (i) => i.customId === 'user_help_ticket_open';
            const collector = response.createMessageComponentCollector({ filter, time: 3600000 }); // 1 hour

            collector.on('collect', async (interaction) => {
                // Permission Logic: If someone else presses the button when it's restricted
                if (targetUser && interaction.user.id !== targetUser.id) {
                    return interaction.reply({ content: '❌ هذا الزر ليس متاح لك', ephemeral: true });
                }

                // Show loading state & disable the button
                const disabledContainer = new ContainerBuilder()
                    .setAccentColor(0x5865F2)
                    .addTextDisplayComponents(textDisplay =>
                        textDisplay.setContent(content)
                    )
                    .addSectionComponents(section => section
                        .addTextDisplayComponents(textDisplay => textDisplay.setContent('** **'))
                        .setButtonAccessory(button =>
                            button.setCustomId('user_help_ticket_open')
                                .setLabel('opened')
                                .setStyle(ButtonStyle.Secondary)
                                .setDisabled(true)
                        )
                    );

                // We edit the original message safely before handling the interaction
                await response.edit({
                    components: [disabledContainer],
                    flags: MessageFlags.IsComponentsV2
                }).catch(() => null);

                // Call existing ticket function to create the ticket immediately
                // We use the "guide" category as default for help tickets
                await createTicketFromModal(interaction, 'guide', 'طلب مساعدة (User Help)', null);
            });

            collector.on('end', async () => {
                // Disable button when collector ends
                const endedContainer = new ContainerBuilder()
                    .setAccentColor(0x2b2d31) // Darker color to indicate expiration
                    .addTextDisplayComponents(textDisplay =>
                        textDisplay.setContent(content)
                    )
                    .addSectionComponents(section => section
                        .addTextDisplayComponents(textDisplay => textDisplay.setContent('** **'))
                        .setButtonAccessory(button =>
                            button.setCustomId('user_help_ticket_open')
                                .setLabel('opened')
                                .setStyle(ButtonStyle.Secondary)
                                .setDisabled(true)
                        )
                    );
                await response.edit({
                    components: [endedContainer],
                    flags: MessageFlags.IsComponentsV2
                }).catch(() => null);
            });

        } catch (error) {
            console.error("❌ Error in userhelp command:", error);
        }
    }

