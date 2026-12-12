/**
 * @fileoverview Ready Event — Study & Chill Ticket System
 * Fires once the bot is ready.
 * Clean logging + dynamic status rotation.
 */

const Event = require('../../structures/Event');

module.exports = new Event({
    name: 'ready',
    once: true,

    run: async (client) => {
        const startupMs = Date.now() - client.loginTimestamp;
        const guildCount = client.guilds.cache.size;

        const shardId = client.shard?.ids?.[0];
        const shardTag = shardId !== undefined ? `[Shard #${shardId}]` : '';

        // ── Enhanced Logging ────────────────────────────────────────────────
        client.logger.success(
            `✨ ${shardTag} ${client.user.tag} is now online!\n` +
            `📚 Serving ${guildCount} server(s)\n` +
            `⚡ Ready in ${startupMs}ms`
        );

        // ── Study & Chill Status Rotation ───────────────────────────────────
        const statuses = [
            () => ({
                name: "📰 Study & Chill Tickets",
                type: 0
            }),
            () => ({
                name: "🎫 Managing Tickets",
                type: 0
            }),
            () => ({
                name: "📚 Focus & Chill",
                type: 3
            }),
            () => ({
                name: `${client.config.commands.prefix.symbol}help`,
                type: 0 // PLAYING
            }),
        ];

        let i = 0;

        setInterval(() => {
            const status = statuses[i]();

            client.user.setPresence({
                activities: [status],
                status: 'online'
            });

            i = (i + 1) % statuses.length;
        }, 15000);
    }
});