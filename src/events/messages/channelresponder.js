
const Event = require('../../structures/Event');

const Responders = {
    Vouches: {
        Gif: 'https://res.cloudinary.com/dsip33zgu/image/upload/v1796873411/valhalla_divider_title_juq2ll.gif',
        Channelid: '1071936356302991460'
    },
    Feedback: {
    Gif: 'https://res.cloudinary.com/dsip33zgu/image/upload/v1796873410/valhalla_divider_comet_pzxxgf.gif',
    Channelid: '1544354777041739827'
    }
}

module.exports = new Event({
    name: 'messageCreate',
    run: async (client, message) => {
        try {
            if (message.author.bot || !message.guild) return;

            const responder = Object.values(Responders).find(
                item => item.Channelid === message.channel.id
            );

            if (!responder) return;
            await message.channel.send(responder.Gif);

        } catch (error) {
            client.logger.error(
                `AutoResponder Error: ${error.stack || error}`
            );
        }
    }
});
