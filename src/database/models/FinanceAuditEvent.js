const mongoose = require('mongoose');

const financeAuditEventSchema = new mongoose.Schema({
    eventId: { type: String, required: true, unique: true },
    entry: { type: mongoose.Schema.Types.Mixed, required: true },
    status: { type: String, enum: ['processing', 'complete'], default: 'processing', required: true },
    lockedAt: { type: Date, required: true, default: Date.now },
    discordMessageId: { type: String, default: null }
}, { versionKey: false, collection: 'financeauditevents' });

module.exports = mongoose.models.FinanceAuditEvent
    || mongoose.model('FinanceAuditEvent', financeAuditEventSchema);
