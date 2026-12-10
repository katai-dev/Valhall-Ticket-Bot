/**
 * @fileoverview ticketConfigManager
 * Safely fetches, validates, and provides defaults for the Ticket System module.
 */

const DEFAULT_TICKET_CONFIG = {
    categories: {
        order: null,
        support: null,
        contact: null,
        complaint: null,
        closed: null
    },
    categoryRoles: {
        order: null,
        support: null,
        contact: null,
        complaint: null
    },
    ticketsManagerRole: null,
    staffRoles: [],
    logChannel: null,
    transcriptChannel: null,
    ratingChannel: null,
    autoCloseHours: 72
};

/**
 * Validates and merges the raw DB module data with safe defaults.
 * @param {Object} rawConfig - The raw data from settings.modules.get('tickets')
 * @returns {Object} A complete and safe config object
 */
function sanitizeTicketConfig(rawConfig) {
    if (!rawConfig || typeof rawConfig !== 'object') {
        return JSON.parse(JSON.stringify(DEFAULT_TICKET_CONFIG));
    }

    return {
        categories: {
            ...DEFAULT_TICKET_CONFIG.categories,
            ...(rawConfig.categories || {})
        },
        categoryRoles: {
            ...DEFAULT_TICKET_CONFIG.categoryRoles,
            ...(rawConfig.categoryRoles || {})
        },
        ticketsManagerRole: rawConfig.ticketsManagerRole || DEFAULT_TICKET_CONFIG.ticketsManagerRole,
        staffRoles: Array.isArray(rawConfig.staffRoles) ? rawConfig.staffRoles : DEFAULT_TICKET_CONFIG.staffRoles,
        logChannel: rawConfig.logChannel || DEFAULT_TICKET_CONFIG.logChannel,
        transcriptChannel: rawConfig.transcriptChannel || DEFAULT_TICKET_CONFIG.transcriptChannel,
        ratingChannel: rawConfig.ratingChannel || DEFAULT_TICKET_CONFIG.ratingChannel,
        autoCloseHours: typeof rawConfig.autoCloseHours === 'number' ? rawConfig.autoCloseHours : DEFAULT_TICKET_CONFIG.autoCloseHours
    };
}

/**
 * Fetches the safe ticket configuration for a guild.
 * @param {import('../../client/GalaxyClient')} client 
 * @param {string} guildId 
 * @returns {Promise<Object>}
 */
async function getTicketConfig(client, guildId) {
    if (!guildId) return sanitizeTicketConfig(null);
    
    const GuildSettings = client.db.model('GuildSettings');
    const settings = await GuildSettings.getOrCreate(guildId).catch(() => null);
    
    const rawConfig = settings?.modules?.get('tickets');
    return sanitizeTicketConfig(rawConfig);
}

module.exports = {
    getTicketConfig,
    sanitizeTicketConfig,
    DEFAULT_TICKET_CONFIG
};
