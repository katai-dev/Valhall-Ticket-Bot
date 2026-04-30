const mongoose = require('mongoose');
const GuildSettings = require('./src/database/models/GuildSettings');
require('dotenv').config();

async function validate() {
    await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI, { dbName: 'prod' });
    const settings = await GuildSettings.findOne({ guildId: '1354888286014799902' });
    
    if (!settings) {
        console.log('? GuildSettings not found for the test guild.');
        process.exit(1);
    }
    
    const tickets = settings.modules?.get('tickets');
    if (!tickets) {
        console.log('? modules.get(	ickets) is missing.');
        process.exit(1);
    }
    
    console.log('? Tickets module exists.');
    console.log('--- Validating Schema Structure ---');
    console.log('Categories:', Object.keys(tickets.categories || {}).length === 6 ? '? OK' : '? FAILED');
    console.log('Roles:', Object.keys(tickets.categoryRoles || {}).length === 5 ? '? OK' : '? FAILED');
    console.log('Auto Close:', tickets.autoCloseHours === 72 ? '? OK' : '? FAILED');
    
    await mongoose.disconnect();
}
validate().catch(console.error);
