const mongoose = require('mongoose');

module.exports = mongoose.model('IntegrationNonce', new mongoose.Schema({
    nonce: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, expires: 0 }
}, { versionKey: false }));
