const mongoose = require('mongoose');

module.exports = mongoose.model('IntegrationTicketLock', new mongoose.Schema({
    _id: { type: String },
    lockedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true, expires: 0 }
}, { versionKey: false }));
