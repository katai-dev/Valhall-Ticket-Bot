const MessageCommand = require('../../../structures/MessageCommand');
const { PermissionFlagsBits } = require('discord.js');

module.exports = new MessageCommand({
    name: 'reload',
    description: 'Reload and redeploy bot commands (developers only)',
    aliases: ['redeploy', 'refreshcmds'],
    deleteCommand: true,
    ownerOnly: true,
    devOnly: true,
});

module.exports.run = async (client, message, args) => {

    const msg = await message.reply('🔄 Reloading commands and updating Discord...');

    try {
        // Clear cache so any edited commands are re-read
        client.commands.prefix.clear();
        client.commands.slash.clear();
        client.commands.context.clear();
        client.commands.aliases.clear();

        // Clear this to avoid duplicate registrations
        client.restCommandsBody = [];

        // Reload files
        client._commandHandler.load();

        // Push commands to the Discord API
        await client._commandHandler.register({ enabled: false });

        await msg.edit('✅ **Done!**\nCommands reloaded and updated successfully.');
    } catch (error) {
        console.error('❌ Error during redeploy:', error);
        await msg.edit(`⚠️ An error occurred during reload:\n\`\`\`js\n${error.message}\n\`\`\``);
    }
};
