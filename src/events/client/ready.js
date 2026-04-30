const Event = require('../../structures/Event');

module.exports = new Event({
    name: 'ready',
    once: true
});

module.exports.run = async (client) => {
    client.logger.success(`Ticket system ready — Logged in as ${client.user.tag}`);
};
