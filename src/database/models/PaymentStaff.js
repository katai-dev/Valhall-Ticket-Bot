const mongoose = require('mongoose');

const paymentStaffSchema = new mongoose.Schema({
    guildId: { type: String, required: true },
    discordUserId: { type: String, required: true },
    active: { type: Boolean, default: true, index: true },
    addedAt: { type: Date, default: Date.now },
    addedBy: { type: String, default: null }
}, { timestamps: true, collection: 'paymentstaff' });

paymentStaffSchema.index({ guildId: 1, discordUserId: 1 }, { unique: true });

module.exports = mongoose.models.PaymentStaff || mongoose.model('PaymentStaff', paymentStaffSchema);
