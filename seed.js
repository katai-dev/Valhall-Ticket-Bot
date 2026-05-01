/**
 * seed.js — One-time migration script
 * Populates GuildSettings.ticketSettings with values from the old .env
 * Run once: node seed.js
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const mongoose = require('mongoose');
const GuildSettings = require('./src/database/models/GuildSettings');

const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI;
const GUILD_ID = '1354888286014799902'; // s4c guild

const ticketSettings = {
    categories: {
        guide: '1496154912747159702',
        contact: '1385959947879186462',
        verify: '1478132037872521367',
        complaint: '1385959436345938091',
        staffComplaint: '1382775637613481984',
        closed: '1385960439829106804'
    },
    categoryRoles: {
        guide: '1496155478089269370',
        contact: '1496155481159368796',
        verify: '1496155484304969907',
        complaint: '1496155486901239899',
        staffComplaint: '1496155500373344439'
    },
    ticketsManagerRole: '1496157225826127942',
    staffRoles: ['1382774902402322472'],
    pointsManagers: ['597786610331025410'],
    logChannel: '1382776704749011005',
    transcriptChannel: '1382776711313100830',
    staffPointsLogChannel: '1499719052250058782', // قم بتغييرها للأي دي الخاص باللوج
    ratingChannel: null,   // channel_id was placeholder
    autoCloseHours: 72
};

async function seed() {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGO_URI, { dbName: 'prod' });
    console.log('Connected!');

    const settings = await GuildSettings.getOrCreate(GUILD_ID);

    if (!settings.modules) settings.modules = new Map();
    settings.modules.set('tickets', ticketSettings);

    await settings.save();

    console.log('✅ GuildSettings seeded successfully for guild:', GUILD_ID);
    console.log(JSON.stringify(settings.modules.get('tickets'), null, 2));

    await mongoose.disconnect();
    console.log('Done.');
}

seed().catch(err => {
    console.error('❌ Seed failed:', err.message);
    process.exit(1);
});
