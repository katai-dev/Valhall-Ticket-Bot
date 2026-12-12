/**
 * @fileoverview TicketBot — Configuration
 * Follows the exact GalaxyHandlerV1 config structure.
 * Ticket-specific settings live under the `ticket` key.
 */

const config = {

    // ─── Bot Settings ─────────────────────────────────────────────────────────
    bot: {
        intents: [
            'Guilds',
            'GuildMembers',
            'GuildMessages',
            'MessageContent',
            'DirectMessages'
        ],
        partials: [
            'Channel',
            'GuildMember',
            'Message',
            'User'
        ],
        presence: {
            status: 'online',
            activities: [{ name: 'Valhalla Tickets 🎫', type: 4 }]
        }
    },

    // ─── Development Settings ──────────────────────────────────────────────────
    development: {
        enabled: process.env.IS_DEV === 'true',
        guildId: process.env.GUILD_ID || ''
    },

    // ─── Command Settings ──────────────────────────────────────────────────────
    commands: {
        prefix: {
            enabled: true,
            symbol: process.env.PREFIX || '$',
            deleteCommandMessages: false
        },
        slash: { enabled: true },
        contextMenus: { enabled: false }
    },

    // ─── System Settings ──────────────────────────────────────────────────────
    systems: {
        cooldowns: {
            defaultSeconds: 3,
            defaultScope: 'user'
        },
        locale: {
            default: 'en',
            fallback: 'en'
        },
        logging: {
            file: {
                enabled: true,
                dir: './logs'
            },
            webhook: {
                enabled: !!process.env.LOG_WEBHOOK_URL,
                url: process.env.LOG_WEBHOOK_URL || ''
            }
        }
    },

    // ─── Users ────────────────────────────────────────────────────────────────
    users: {
        ownerId: process.env.OWNER_ID || '',
        developers: (process.env.DEV_IDS || '').split(',').filter(Boolean)
    },

    // ─── System Messages ──────────────────────────────────────────────────────
    messages: {
        NOT_BOT_OWNER: '❌ This command can only be used by the bot owner.',
        NOT_BOT_DEVELOPER: '❌ This command can only be used by bot developers.',
        NOT_GUILD_OWNER: '❌ This command can only be used by the server owner.',
        MISSING_PERMISSIONS: '❌ You do not have the required permissions to use this command.',
        COMPONENT_AUTHOR_ONLY: '❌ This interaction is not for you.',
        COOLDOWN: '⏳ Please wait **{time}s** before using this command again.',
        COMMAND_ERROR: '⚠️ An unexpected error occurred while running this command.',
        NOT_IN_GUILD: '❌ This command can only be used in a server.'
    }
};

module.exports = config;
