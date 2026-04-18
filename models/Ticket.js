const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema({
    ticketNumber: { type: Number, required: true },
    userId:       { type: String, required: true },
    channelId:    { type: String, required: true },
    category:     { type: String, required: true },
    subject:      { type: String, default: null },      // from intake form
    description:  { type: String, default: null },      // from intake form
    claimedBy:    { type: String, default: null },      // userId of staff who claimed
    status:       { type: String, enum: ['open', 'closed'], default: 'open' },
    createdAt:    { type: Date, default: Date.now },
    closedAt:     { type: Date },
    deletedBy:    { type: String, default: null }
});

module.exports = mongoose.model('Ticket', ticketSchema);
