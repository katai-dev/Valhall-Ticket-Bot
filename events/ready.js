const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');
const config = require('../config.json');

module.exports = {
    name: 'ready',
    once: true,
    async execute(client) {
        console.log(`✅ Logged in as ${client.user.tag}`);

        const commands = [];
        const commandsPath = path.join(__dirname, '../commands');
        if (fs.existsSync(commandsPath)) {
            const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));
            for (const file of commandFiles) {
                const filePath = path.join(commandsPath, file);
                const command = require(filePath);
                if ('data' in command && 'execute' in command) {
                    commands.push(command.data.toJSON());
                }
            }

            const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
            try {
                const guildId = config.guildId;
                const clientId = config.clientId || client.user.id;
                
                if (guildId && guildId !== 'YOUR_GUILD_ID_HERE') {
                    console.log(`Started refreshing ${commands.length} application (/) commands for guild ${guildId}.`);
                    await rest.put(
                        Routes.applicationGuildCommands(clientId, guildId),
                        { body: commands },
                    );
                    console.log(`Successfully reloaded ${commands.length} application (/) commands.`);
                }
            } catch (error) {
                console.error(error);
            }
        }
    },
};
