require('dotenv').config();
const { Client, GatewayIntentBits, Collection } = require('discord.js');
const { connectDB } = require('./database/db');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

client.commands = new Collection();
client.collection = {
    components: {
        buttons: new Collection()
    }
};

// Connect to MongoDB
connectDB();

// Load Handlers
require('./handlers/eventHandler')(client);
require('./handlers/commandHandler')(client);
const ComponentsHandler = require('./handlers/ComponentsHandler');
new ComponentsHandler(client).load();

client.login(process.env.DISCORD_TOKEN);
