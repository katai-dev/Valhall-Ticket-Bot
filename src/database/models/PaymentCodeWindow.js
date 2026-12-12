const mongoose = require('mongoose');

module.exports = mongoose.model('PaymentCodeWindow', new mongoose.Schema({
    _id: { type: Number },
    codeHash: { type: String, required: true },
    consumed: { type: Boolean, default: false },
    consumedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true, expires: 0 }
}, { versionKey: false }));
