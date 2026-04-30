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
        .setDescription('يفتح رسالة مساعدة مع زر لفتح تذكرة مباشرة (يمكن تحديد مستخدم معين)')
        .addUserOption(option =>
            option.setName('target')
                .setDescription('الشخص الموجه له الدعم (إذا تم تحديده، هو فقط من يمكنه الضغط على الزر)')
                .setRequired(false)
        )
});

module.exports.run = async (client, interaction) => {
        try {
            const targetUser = interaction.options.getUser('target');
            const greeting = targetUser ? `أهلا يا ${targetUser} 👋` : `أهلا 👋`;

            const content = `### <:Help:1498581396556611634> الدعم والمساعدة\n\n` +
                `${greeting}\n\n` +
                `لو عندك مشكلة في فهم التطبيق أو طريقة المذاكرة، تقدر تفتح تيكت من هنا  \n` +
                `وهيتم الرد عليك وشرح كل حاجة بشكل بسيط وواضح\n\n` +
                `🎥 **فيديو الشرح:**\n` +
                `https://cdn.discordapp.com/attachments/1489595699749191902/1489596063290626240/ScreenRecording_04-03-2026_14-01-19_1.mov\n\n` +
                `---\n` +
                `> ☕ **Study & Chill** — مجتمع الدراسة والراحة 🌸\n` +
                `> <t:${Math.floor(Date.now() / 1000)}:f> (<t:${Math.floor(Date.now() / 1000)}:R>)`;

            const ticketContainer = new ContainerBuilder()
                .setAccentColor(0x5865F2) // Blurple - Calm modern color
                .addTextDisplayComponents(textDisplay =>
                    textDisplay.setContent(content)
                )
                .addSectionComponents(section => section
                    .addTextDisplayComponents(textDisplay => textDisplay.setContent('** **'))
                    .setButtonAccessory(button =>
                        button.setCustomId('user_help_ticket_open_slash')
                            .setLabel('🎫 فتح تذكرة')
                            .setStyle(ButtonStyle.Primary)
                    )
                );

            const response = await interaction.reply({
                components: [ticketContainer],
                flags: MessageFlags.IsComponentsV2,
                fetchReply: true
            });

            // Restrict Interaction: InteractionCollector / ButtonInteraction check
            const filter = (i) => i.customId === 'user_help_ticket_open_slash';
            const collector = response.createMessageComponentCollector({ filter, time: 3600000 }); // 1 hour

            collector.on('collect', async (btnInteraction) => {
                // Permission Logic: If a target user is defined, restrict button to that user
                if (targetUser && btnInteraction.user.id !== targetUser.id) {
                    return btnInteraction.reply({ content: '❌ هذا الزر ليس متاح لك', ephemeral: true });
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
                            button.setCustomId('user_help_ticket_open_slash')
                                .setLabel('opened')
                                .setStyle(ButtonStyle.Secondary)
                                .setDisabled(true)
                        )
                    );

                await interaction.editReply({
                    components: [disabledContainer],
                    flags: MessageFlags.IsComponentsV2
                }).catch(() => null);

                // Call existing ticket function to create the ticket immediately
                await createTicketFromModal(btnInteraction, 'guide', 'طلب مساعدة (User Help)', null);
            });

            collector.on('end', async () => {
                // Disable button when collector ends
                const endedContainer = new ContainerBuilder()
                    .setAccentColor(0x2b2d31) // Darker color
                    .addTextDisplayComponents(textDisplay =>
                        textDisplay.setContent(content)
                    )
                    .addSectionComponents(section => section
                        .addTextDisplayComponents(textDisplay => textDisplay.setContent('** **'))
                        .setButtonAccessory(button =>
                            button.setCustomId('user_help_ticket_open_slash')
                                .setLabel('opened')
                                .setStyle(ButtonStyle.Secondary)
                                .setDisabled(true)
                        )
                    );
                await interaction.editReply({
                    components: [endedContainer],
                    flags: MessageFlags.IsComponentsV2
                }).catch(() => null);
            });

        } catch (error) {
            console.error("❌ Error in slash userhelp command:", error);
        }
    }

