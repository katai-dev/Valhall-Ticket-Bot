const fs = require('fs');
const path = require('path');

module.exports = (client) => {
    const commandsPath = path.join(__dirname, '../prefixCommands');
    if (!fs.existsSync(commandsPath)) fs.mkdirSync(commandsPath);
    
    const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));
    let count = 0;
    
    for (const file of commandFiles) {
        const filePath = path.join(commandsPath, file);
        const command = require(filePath);
        
        if (command.name && command.execute) {
            client.prefixCommands.set(command.name, command);
            
            if (command.aliases && Array.isArray(command.aliases)) {
                command.aliases.forEach(alias => {
                    client.aliases.set(alias, command.name);
                });
            }
            count++;
        } else {
            console.log(`[WARNING] The prefix command at ${filePath} is missing a required "name" or "execute" property.`);
        }
    }
    console.log(`✅ Loaded ${count} prefix commands.`);
};
