const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema({
    guildId: { type: String, required: true, unique: true },
    categories: {
        type: Map,
        of: Number,
        default: {}
    }
});

// Static helper: atomically increment and return the new count
counterSchema.statics.nextCount = async function (guildId, category) {
    const doc = await this.findOneAndUpdate(
        { guildId },
        { $inc: { [`categories.${category}`]: 1 } },
        { returnDocument: 'after', upsert: true }
    );
    return doc.categories.get(category);
};

module.exports = mongoose.model('Counter', counterSchema);
