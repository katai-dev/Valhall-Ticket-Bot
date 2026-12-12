const mongoose = require('mongoose');

const pointsSchema = new mongoose.Schema(
    {
        userId: {
            type: String,
            required: true,
            unique: true,
            index: true
        },
        points: {
            type: Number,
            default: 0,
            min: 0
        },
        lastUpdated: {
            type: Date,
            default: Date.now
        },
        totalClaims: {
            type: Number,
            default: 0
        }
    },
    { timestamps: true }
);

const Points = mongoose.models.Points || mongoose.model('Points', pointsSchema);
module.exports = Points;
