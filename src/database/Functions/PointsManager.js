const points = require('../../database/models/Points');

class PointsManager {
    constructor() {
        this.pointsModel = points;
    }

    /**
     * Get user's current points
     * @param {string} userId
     * @returns {Promise<number>}
     */
    async getPoints(userId) {
        try {
            const user = await points.findOne({ userId });
            return user ? user.points : 0;
        } catch (err) {
            console.error('❌ Error getting points:', err);
            return 0;
        }
    }

    async getTop() {
        try {
            return await points.find({ points: { $gt: 0 } }).sort({ points: -1 });
        } catch (err) {
            console.error('❌ Error getting top users:', err);
            return [];
        }
    }

    /**
     * Add points to a user
     * @param {string} userId
     * @param {number} [amount=1]
     * @param {import('discord.js').Client} [client]
     * @param {string} [executorId]
     * @param {string} [guildId]
     * @returns {Promise<number>} new total
     */
    async addPoints(userId, amount = 1, client = null, executorId = null, guildId = null) {
        try {
            const result = await points.findOneAndUpdate(
                { userId },
                {
                    $inc: { points: amount, totalClaims: amount > 0 ? 1 : 0 },
                    $set: { lastUpdated: new Date() }
                },
                { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
            );

            if (client && executorId && guildId) {
                await this._logAction(client, guildId, 'Add', userId, amount, executorId);
            }

            return result.points;
        } catch (err) {
            console.error('❌ Error adding points:', err);
            throw err;
        }
    }

    /**
     * Remove points from a user
     * @param {string} userId
     * @param {number} [amount=1]
     * @param {import('discord.js').Client} [client]
     * @param {string} [executorId]
     * @param {string} [guildId]
     * @returns {Promise<number>} new total
     */
    async removePoints(userId, amount = 1, client = null, executorId = null, guildId = null) {
        try {
            const result = await points.findOneAndUpdate(
                { userId },
                {
                    $inc: { points: -Math.abs(amount) },
                    $set: { lastUpdated: new Date() }
                },
                { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
            );
            if (result.points < 0) {
                result.points = 0;
                await result.save();
            }

            if (client && executorId && guildId) {
                await this._logAction(client, guildId, 'Remove', userId, amount, executorId);
            }

            return result.points;
        } catch (err) {
            console.error('❌ Error removing points:', err);
            throw err;
        }
    }

    /**
     * Set user's points exactly
     * @param {string} userId
     * @param {number} amount
     * @param {import('discord.js').Client} [client]
     * @param {string} [executorId]
     * @param {string} [guildId]
     * @returns {Promise<number>} new total
     */
    async updatePoints(userId, amount, client = null, executorId = null, guildId = null) {
        try {
            const result = await points.findOneAndUpdate(
                { userId },
                {
                    $set: { points: Math.max(0, amount), lastUpdated: new Date() }
                },
                { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
            );

            if (client && executorId && guildId) {
                await this._logAction(client, guildId, 'Update', userId, amount, executorId);
            }

            return result.points;
        } catch (err) {
            console.error('❌ Error updating points:', err);
            throw err;
        }
    }

    /**
     * Get user's leaderboard rank
     * @param {string} userId
     * @returns {Promise<number|string>}
     */
    async getUserRank(userId) {
        try {
            const user = await points.findOne({ userId });
            if (!user) return 'N/A';
            const higherCount = await points.countDocuments({ points: { $gt: user.points } });
            return higherCount + 1;
        } catch (err) {
            console.error('❌ Error getting user rank:', err);
            return 'N/A';
        }
    }

    /**
     * Logs the points action to staffpointsLog channel
     * @private
     */
    async _logAction(client, guildId, action, targetUserId, amount, executorId) {
        try {
            const guild = client.guilds.cache.get(guildId);
            if (!guild) return;

            const GuildSettings = client.db.model('GuildSettings');
            const _guildSettings = await GuildSettings.getOrCreate(guildId);
            const config = _guildSettings?.modules?.get('tickets') ?? {};

            const logChannelId = config.staffPointsLogChannel;
            if (!logChannelId) {
                console.warn(`⚠️ Staff points log channel is not configured for guild ${guildId}.`);
                return;
            }

            const logChannel = guild.channels.cache.get(logChannelId)
                || await guild.channels.fetch(logChannelId).catch(() => null);
            if (!logChannel || !logChannel.isTextBased()) {
                console.warn(`⚠️ Staff points log channel ${logChannelId} could not be found or is not text-based.`);
                return;
            }

            const { EmbedBuilder } = require('discord.js');
            const embed = new EmbedBuilder()
                .setTitle(`Staff Points Log | ${action}`)
                .addFields(
                    { name: 'Target User', value: `<@${targetUserId}>`, inline: true },
                    { name: 'Action', value: action, inline: true },
                    { name: 'Amount', value: amount.toString(), inline: true },
                    { name: 'Executor', value: `<@${executorId}>`, inline: true }
                )
                .setColor(action === 'Add' ? 0x2ecc71 : action === 'Remove' ? 0xe74c3c : 0x3498db)
                .setTimestamp();

            await logChannel.send({ embeds: [embed] });
        } catch (err) {
            console.error('❌ Error logging points action:', err);
        }
    }
}

module.exports = new PointsManager();
