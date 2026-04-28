const mongoose = require('mongoose');
const config = require('../config');

async function connectDB() {
    try {
        const dbName = config.isDev ? 'dev' : 'prod';

        await mongoose.connect(config.mongoUri, {
            dbName: dbName
        });

        console.log(`✅ Connected to MongoDB (${dbName})`);
    } catch (err) {
        console.error('❌ Failed to connect to MongoDB:', err);
    }
}

module.exports = { connectDB };