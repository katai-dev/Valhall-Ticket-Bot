const mongoose = require("mongoose");
const points = require("../Models/Points");

class PointsManager {
    constructor() {
        this.pointsModel = points;
    }
    /**
     * ✅ Get user's current points
     * @param {string} userId
     * @returns {Promise<number>} current points
     */
    async getPoints(userId) {
        try {
            const user = await points.findOne({ userId });
            return user ? user.points : 0;
        } catch (err) {
            console.error("❌ Error getting points:", err);
            return 0;
        }
    }

    async getTop() {
        try {
            const users = await points
                .find({ points: { $gt: 0 } })
                .sort({ points: -1 });
            return users;
        } catch (err) {
            console.error("❌ Error getting top users:", err);
            return [];
        }
    }

    /**
     * ➕ Add points to a user
     * @param {string} userId
     * @param {number} [amount=1]
     * @returns {Promise<number>} new points total
     */
    async addPoints(userId, amount = 1) {
        try {
            const result = await points.findOneAndUpdate(
                { userId },
                {
                    $inc: { points: amount, totalClaims: amount > 0 ? 1 : 0 },
                    $set: { lastUpdated: new Date() },
                },
                { upsert: true, new: true, setDefaultsOnInsert: true },
            );
            return result.points;
        } catch (err) {
            console.error("❌ Error adding points:", err);
            throw err;
        }
    }

    /**
     * ➖ Remove points from a user
     * @param {string} userId
     * @param {number} [amount=1]
     * @returns {Promise<number>} new points total
     */
    async removePoints(userId, amount = 1) {
        try {
            const result = await points.findOneAndUpdate(
                { userId },
                {
                    $inc: { points: -Math.abs(amount) },
                    $set: { lastUpdated: new Date() },
                },
                { upsert: true, new: true, setDefaultsOnInsert: true },
            );

            if (result.points < 0) {
                result.points = 0;
                await result.save();
            }

            return result.points;
        } catch (err) {
            console.error("❌ Error removing points:", err);
            throw err;
        }
    }

    /**
     * 🏅 Get the user's leaderboard rank based on points
     * @param {string} userId
     * @returns {Promise<number|string>} The numeric rank or 'N/A'
     */
    async getUserRank(userId) {
        try {
            const user = await points.findOne({ userId });
            if (!user) return 'N/A';
            
            const higherPointsCount = await points.countDocuments({ points: { $gt: user.points } });
            return higherPointsCount + 1;
        } catch (err) {
            console.error("❌ Error getting user rank:", err);
            return 'N/A';
        }
    }
}

module.exports = new PointsManager();
