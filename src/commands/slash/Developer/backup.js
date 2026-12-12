const { SlashCommandBuilder, AttachmentBuilder, MessageFlags } = require('discord.js');
const SlashCommand = require('../../../structures/SlashCommand');
const { createCombinedDatabaseBackup } = require('../../../utils/combinedDatabaseBackup');

module.exports = new SlashCommand({
    data: new SlashCommandBuilder()
        .setName('backup')
        .setDescription('Create and download a combined Dashboard and bot database backup.'),
    ownerOnly: true,
    cooldown: 30,
    run: async (client, interaction) => {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        let backup;
        try {
            backup = await createCombinedDatabaseBackup(client);
        } catch (error) {
            client.logger.error(`Combined backup failed: ${error?.message || 'unknown error'}`);
            return interaction.editReply('❌ Combined backup failed. Check that both databases are connected and the Dashboard integration URL is reachable.');
        }

        const sizeMb = (backup.bytes / (1024 * 1024)).toFixed(2);
        if (interaction.attachmentSizeLimit && backup.bytes > interaction.attachmentSizeLimit) {
            return interaction.editReply(`✅ Combined backup created (${sizeMb} MB) and saved on the bot server at \`${backup.file}\`, but it exceeds Discord’s ${Math.round(interaction.attachmentSizeLimit / (1024 * 1024))} MB attachment limit.`);
        }
        const attachment = new AttachmentBuilder(backup.file, { name: backup.filename });
        try {
            return await interaction.editReply({
                content: `✅ Combined database backup created (${sizeMb} MB). It contains \`dashboard.json.gz\` and \`bot.json.gz\`.`,
                files: [attachment]
            });
        } catch (error) {
            client.logger.warn(`Combined backup attachment upload failed: ${error?.message || 'unknown error'}`);
            return interaction.editReply(`✅ Combined backup was created on the bot server at \`${backup.file}\`, but Discord could not upload the archive.`);
        }
    }
});
