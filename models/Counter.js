const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema({
    category: { type: String, required: true, unique: true },
    count: { type: Number, default: 0 }
});

// Static helper: atomically increment and return the new count
counterSchema.statics.nextCount = async function (category) {
    const doc = await this.findOneAndUpdate(
        { category },
        { $inc: { count: 1 } },
        { new: true, upsert: true }
    );
    return doc.count;
};

module.exports = mongoose.model('Counter', counterSchema);
