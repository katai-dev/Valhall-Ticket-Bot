const { handleTicketOpen } = require('../utils/ticketCreator');

module.exports = {
    name: 'interactionCreate',
    async execute(interaction, client) {

        // ── Slash Commands ──────────────────────────────────────────────────────
        if (interaction.isChatInputCommand()) {
            const command = client.commands.get(interaction.commandName);
            if (!command) return;
            try {
                await command.execute(interaction);
            } catch (error) {
                console.error(error);
                const method = interaction.deferred ? 'editReply' : 'reply';
                await interaction[method]({ content: 'There was an error executing this command!', ephemeral: true }).catch(() => null);
            }
            return;
        }

        // ── Buttons ─────────────────────────────────────────────────────────────
        if (interaction.isButton()) {
            const { customId } = interaction;

            // ── Dynamic Component Buttons ────────────────────────────────────────
            // Loads and executes components like ClaimTicketButton.js & CloseTicketButton.js
            const component = client.collection?.components?.buttons?.get(customId);
            if (component) {
                try {
                    await component.execute(client, interaction);
                } catch (error) {
                    console.error('Error executing component:', error);
                    const replyMethod = interaction.deferred ? 'editReply' : 'reply';
                    await interaction[replyMethod]({ content: '❌ حدث خطأ أثناء تنفيذ هذا الزر!', ephemeral: true }).catch(() => null);
                }
                return;
            }

            // ── Open Ticket ──────────────────────────────────────────────────────
            // If the button customId wasn't handled by components above but starts with ticket_
            if (customId.startsWith('ticket_')) {
                await handleTicketOpen(interaction);
                return;
            }
        }
    },
};
