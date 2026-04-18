require('dotenv').config();

module.exports = {
  categories: {
    guide:          process.env.CATEGORY_GUIDE,
    contact:        process.env.CATEGORY_CONTACT,
    verify:         process.env.CATEGORY_VERIFY,
    complaint:      process.env.CATEGORY_COMPLAINT,
    staffComplaint: process.env.CATEGORY_STAFF_COMPLAINT,
    closed:         process.env.CATEGORY_CLOSED
  },
  // Per-category roles: each category pings and grants access to its own role
  categoryRoles: {
    guide:          process.env.ROLE_GUIDE,
    contact:        process.env.ROLE_CONTACT,
    verify:         process.env.ROLE_VERIFY,
    complaint:      process.env.ROLE_COMPLAINT,
    staffComplaint: process.env.ROLE_STAFF_COMPLAINT,
  },
  // ticketsManager: sees ALL tickets, no ping
  ticketsManagerRole: process.env.ROLE_TICKETS_MANAGER,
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

