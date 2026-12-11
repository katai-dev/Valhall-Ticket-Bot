const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema({
    ticketNumber: { type: Number, required: true },
    userId:       { type: String, required: true },
    guildId:      { type: String, default: null, index: true },
    websiteOrderId: { type: String },
    websiteUserId: { type: String, default: null },
    channelId:    { type: String, required: true },
    channelUrl:   { type: String, default: null },
    category:     { type: String, required: true },
    subject:      { type: String, default: null },
    description:  { type: String, default: null },
    claimedBy:    { type: String, default: null },
    status:       { type: String, enum: ['open', 'closed', 'deleted'], default: 'open' },
    createdAt:    { type: Date, default: Date.now },
    closedAt:     { type: Date, default: null },
    deletedAt:    { type: Date, default: null },
    deletedBy:    { type: String, default: null }
});

ticketSchema.index({ websiteOrderId: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Ticket', ticketSchema);
