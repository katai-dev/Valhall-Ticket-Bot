/**
 * seed.js — One-time migration script
 * Populates GuildSettings.ticketSettings with values from the old .env
 * Run once: node seed.js
 */

const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const mongoose = require("mongoose");
const GuildSettings = require("./src/database/models/GuildSettings");

const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI;
const GUILD_ID = "685097729080164392"; // Valhalla Guild
const PAYMENT_CODE_CHANNEL_ID = process.env.PAYMENT_CODE_CHANNEL_ID;

if (!/^\d{16,22}$/.test(PAYMENT_CODE_CHANNEL_ID || "")) {
  throw new Error(
    "PAYMENT_CODE_CHANNEL_ID must be set to the restricted payment-code channel ID in .env",
  );
}

const ticketSettings = {
  categories: {
    order: "1580354601545113792",
    support: "1580354652338266222",
    contact: "1580354692960223373",
    complaint: "1580354780289564763",
    closed: "1580354824241946705",
  },
  categoryRoles: {
    order: "1580354926956249223",
    support: "1580354974796488834",
    contact: "1580354992282402858",
    complaint: "1580354998687240243",
  },
  ticketsManagerRole: "1580355350085763083",
  staffRoles: ["1580355438443233441", "1580355350085763083"],
  pointsManagers: ["1580355350085763083"],
  logChannel: "1580348448287236147",
  transcriptChannel: "1580348495418757250",
  staffPointsLogChannel: "1580355948512284732",
  paymentCodeChannel: PAYMENT_CODE_CHANNEL_ID,
  ratingChannel: null, // channel_id was placeholder
  autoCloseHours: 72,
};

async function seed() {
  console.log("Connecting to MongoDB...");
  await mongoose.connect(MONGO_URI, { dbName: "Bot_Prod" });
  console.log("Connected!");

  const settings = await GuildSettings.getOrCreate(GUILD_ID);

  if (!settings.modules) settings.modules = new Map();
  settings.modules.set("tickets", ticketSettings);

  await settings.save();

  console.log("✅ GuildSettings seeded successfully for guild:", GUILD_ID);
  console.log(JSON.stringify(settings.modules.get("tickets"), null, 2));

  await mongoose.disconnect();
  console.log("Done.");
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err.message);
  process.exit(1);
});
