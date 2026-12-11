const MessageCommand = require('../../../structures/MessageCommand');
const { ContainerBuilder, MessageFlags } = require('discord.js');

module.exports = new MessageCommand({
    name: 'help',
    description: 'Show all ticket system commands',
    aliases: ['thelp', 'ticketcommands', 'tickethelp']
});

module.exports.run = async (client, message, args) => {
    try {
        const prefix = client.config.commands.prefix.symbol || '$';
        const container = new ContainerBuilder()
            .setAccentColor(0x5865F2)
            .addTextDisplayComponents(text => text.setContent(
                `## 🎟️ Ticket System — Commands\n\n` +
                `**🎫 Tickets**\n` +
                `> \`/new\` · \`${prefix}new\` — Open a ticket for a user\n` +
                `> \`/close\` · \`${prefix}close\` — Close the current ticket\n` +
                `> \`/open\` · \`${prefix}open\` — Reopen a closed ticket\n` +
                `> \`/delete\` · \`${prefix}delete\` — Permanently delete a ticket\n` +
                `> \`/userhelp\` · \`${prefix}userhelp\` — Send a support message to a user\n\n` +
                `**👥 Users**\n` +
                `> \`/adduser\` · \`${prefix}adduser\` — Add a user to the ticket\n` +
                `> \`/removeuser\` · \`${prefix}remove\` — Remove a user from the ticket\n\n` +
                `**⚙️ Administration**\n` +
                `> \`/rename\` · \`${prefix}rename\` — Rename the ticket channel\n` +
                `> \`/move\` — Move the ticket to another category *(Slash Only)*\n` +
                `> \`${prefix}setup\` — Set up the ticket panel *(Prefix Only)*\n\n` +
                `**💳 Valhalla Orders**\n` +
                `> \`$paid [code]\` or \`$paid [orderId] [code]\` — Confirm payment\n` +
                `> \`$release [code]\` or \`$release [orderId] [code]\` — Release or retry keys\n\n` +
                `**🏆 Staff Points**\n` +
                `> \`/mypoints\` · \`${prefix}mypoints\` — View your points\n` +
                `> \`/staffpoints\` · \`${prefix}staffpoints\` — View a staff member's points\n` +
                `> \`/staffrank\` · \`${prefix}staffrank\` — Staff leaderboard by points\n` +
                `> \`/increasepoints\` · \`${prefix}increasepoints\` — Add points\n` +
                `> \`/decreasepoints\` · \`${prefix}decreasepoints\` — Deduct points\n\n` +
                `**📊 System & Utilities**\n` +
                `> \`/stats\` · \`${prefix}stats\` — Ticket statistics\n` +
                `> \`/ping_slash\` · \`${prefix}ping\` — Bot latency (Ping)\n` +
                `> \`${prefix}role\` — Auto-responder system *(Prefix Only)*`
            ));

        await message.reply({
            components: [container],
            flags: MessageFlags.IsComponentsV2
        });
    } catch (error) {
        console.error(error);
    }
}
