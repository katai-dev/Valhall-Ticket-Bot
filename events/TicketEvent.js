// ⚠️ DISABLED — Welcome message has been moved to utils/ticketCreator.js
// This file is kept as a no-op to avoid breaking the event handler loader.
// The channelCreate event is intentionally not registered here anymore.
// Reason: ticketCreator.js has direct access to interaction.user, allowing
//         us to @mention the ticket creator without fetching audit logs.

module.exports = {
    name: 'channelCreate',
    disabled: true,
    execute: async () => {},
};
