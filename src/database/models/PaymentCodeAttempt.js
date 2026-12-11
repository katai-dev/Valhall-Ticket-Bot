const mongoose = require('mongoose');

module.exports = mongoose.model('PaymentCodeAttempt', new mongoose.Schema({
    _id: { type: String },
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true, expires: 0 }
}, { versionKey: false }));
