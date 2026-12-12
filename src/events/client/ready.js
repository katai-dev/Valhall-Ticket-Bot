/**
 * @fileoverview Ready Event — Valhalla Ticket System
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

        const websiteLink = process.env.WEBSITE_LINK || process.env.website_link || '';
        const discordLink = process.env.VALHALLA_DISCORD || '';
        const bio = [
            'Welcome To Valhalla Store!',
            '',
            'Our official website:',
            websiteLink,
            '',
            'Join Our Server:',
            discordLink
        ].join('\n');

        if (websiteLink && discordLink) {
            try {
                await client.application.edit({ description: bio });
            } catch (error) {
                client.logger.error(`Failed to update bot description: ${error.message}`);
            }
        }

        // ── Valhalla Status Rotation ───────────────────────────────────
        const statuses = [
            () => ({
                name: "👻 Valhalla Tickets",
                type: 0
            }),
            () => ({
                name: "🎫 Managing Tickets",
                type: 0
            }),
            () => ({
                name: "💰 Fast & Trust",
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