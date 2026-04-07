const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require("discord.js");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("tickethelp")
        .setDescription("Explain ticket system commands"),

    execute: async (interaction) => {
        try {
            const container = new ContainerBuilder()
                .setAccentColor(0xB7B7B7)
                .addTextDisplayComponents(text => text.setContent(
                    `### Ticket System Commands\n` +
                    `1. **/mypoints** - \`mypoints\`\n` +
                    `2. **/increasepoints** - \`increasepoints\`\n` +
                    `3. **/decreasepoints** - \`decreasepoints\`\n` +
                    `4. **/staffpoints** - \`staffpoints\`\n` +
                    `5. **/staffrank** - \`staffrank\``
                ));

            await interaction.reply({ 
                components: [container],
                flags: MessageFlags.IsComponentsV2 
            });
        } catch (error) {
            console.error(error);
        }
    },
};
