const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const GalaxyClient = require('./client/GalaxyClient');
const config       = require('./config');

const client = new GalaxyClient(config);

const { startIntegrationServer } = require('./integration/server');
if (!process.env.WEBSITE_API_URL) throw new Error('WEBSITE_API_URL is required for the Valhalla integration.');
if (!process.env.GUILD_ID) throw new Error('GUILD_ID is required to create and link Valhalla tickets.');
if (!process.env.INTEGRATION_SHARED_SECRET || process.env.INTEGRATION_SHARED_SECRET.length < 48) {
    throw new Error('INTEGRATION_SHARED_SECRET must contain at least 48 characters.');
}
const websiteApi = new URL(process.env.WEBSITE_API_URL);
if (!['http:', 'https:'].includes(websiteApi.protocol)) throw new Error('WEBSITE_API_URL must use HTTP or HTTPS.');
client.once('ready', () => {
    startIntegrationServer(client);
});

// Register global error handlers before connecting
client.systems.errors.register();

// Connect to Discord
client.connect();
