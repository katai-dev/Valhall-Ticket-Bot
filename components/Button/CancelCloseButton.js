const { MessageFlags } = require('discord.js');

module.exports = {
    customId: 'cancel_close',
    type: 'button',
    async execute(client, interaction) {
        try {
            await interaction.message.delete().catch(() => null);
        } catch (error) {
            console.error('CancelClose error:', error);
        }
    }
};
