require('dotenv').config();
const config = require('./config');
const { Client, GatewayIntentBits, Collection } = require('discord.js');
const { connectDB } = require('./database/db');
const { runAutoClose } = require('./jobs/autoClose');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.DirectMessages   // needed to DM rating prompts
    ]
});

client.commands = new Collection();
client.prefixCommands = new Collection();
client.aliases = new Collection();
client.collection = {
    components: {
        buttons: new Collection()
    }
};

// Connect to MongoDB
connectDB();

// Global Error Handlers to prevent bot crashes
process.on('unhandledRejection', (reason, p) => {
    console.error('Unhandled Rejection at:', p, 'reason:', reason);
});
process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
});
client.on('error', (err) => {
    console.error('Discord Client Error:', err);
});

// Load Handlers
require('./handlers/eventHandler')(client);
require('./handlers/commandHandler')(client);
require('./handlers/prefixHandler')(client);
const ComponentsHandler = require('./handlers/ComponentsHandler');
new ComponentsHandler(client).load();

// Start auto-close job after bot is ready (runs every 30 minutes)
client.once('ready', () => {
    console.log('🔄 Auto-close job started (interval: 30 min)');
    runAutoClose(client); // Run once on startup
    setInterval(() => runAutoClose(client), 30 * 60 * 1000);
});

client.login(config.token);
