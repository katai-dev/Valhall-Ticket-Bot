const mongoose = require('mongoose');
const config = require('../config');

async function connectDB() {
    try {
        await mongoose.connect(config.mongoUri || 'mongodb://localhost:27017/ticketbot', {
        });
        console.log('✅ Connected to MongoDB.');
    } catch (err) {
        console.error('❌ Failed to connect to MongoDB:', err);
    }
}

module.exports = { connectDB };
