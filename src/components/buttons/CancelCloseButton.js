const Button = require('../../structures/Button');
const { MessageFlags } = require('discord.js');

module.exports = new Button({
    customId: 'cancel_close'
});

module.exports.run = async (client, interaction) => {
        try {
            await interaction.message.delete().catch(() => null);
        } catch (error) {
            console.error('CancelClose error:', error);
        }
    }

