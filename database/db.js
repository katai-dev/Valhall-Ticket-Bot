const mongoose = require('mongoose');

async function connectDB() {
    try {
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/ticketbot', {
        });
        console.log('✅ Connected to MongoDB.');
    } catch (err) {
        console.error('❌ Failed to connect to MongoDB:', err);
    }
}

module.exports = { connectDB };
