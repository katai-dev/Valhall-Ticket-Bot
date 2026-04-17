require('dotenv').config();

module.exports = {
  categories: {
    help: process.env.CATEGORY_HELP,
    admin: process.env.CATEGORY_ADMIN,
    orders: process.env.CATEGORY_ORDERS,
    complaint: process.env.CATEGORY_COMPLAINT,
    staff_complaint: process.env.CATEGORY_STAFF_COMPLAINT,
    closed: process.env.CATEGORY_CLOSED
  },
  staffRoles: process.env.STAFF_ROLES ? process.env.STAFF_ROLES.split(',') : [],
  logChannel: process.env.LOG_CHANNEL,
  transcriptChannel: process.env.TRANSCRIPT_CHANNEL,
  ratingChannel: process.env.RATING_CHANNEL,
  autoCloseHours: parseInt(process.env.AUTO_CLOSE_HOURS || 48),
  clientId: process.env.CLIENT_ID,
  guildId: process.env.GUILD_ID,
  prefix: process.env.PREFIX || '!',
  token: process.env.DISCORD_TOKEN,
  mongoUri: process.env.MONGO_URI
};
