const Button = require('../../structures/Button');
const {
    ContainerBuilder,
    MessageFlags,
    ButtonStyle,
    ButtonBuilder
} = require("discord.js");
const PointsManager = require("../../database/Functions/PointsManager");

const Ticket = require('../../database/models/Ticket');
const { safeRename } = require('../../utils/safeRename');

// In-memory lock map per message to prevent race conditions during claim
const claimLocks = new Map();

module.exports = new Button({
    customId: "staffButton"
});

module.exports.run = async (client, interaction) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = interaction?.guildId ? await GuildSettings.getOrCreate(interaction.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

    const { member, channel, message, user } = interaction;

    // 1. Permission Check
    const allowedRoles = config.staffRoles || [];
    const isStaff = member.roles.cache.some(role => allowedRoles.includes(role.id));

    if (!isStaff) {
        return interaction.reply({
            content: "⛔ **Sorry!**\n> Please wait for a support team member to respond to your ticket.\n> Thank you for your patience 💙",
            ephemeral: true
        });
    }

    // 2. Ticket Status Check
    const ticketData = await Ticket.findOne({ channelId: channel.id });
    if (!ticketData || ticketData.status !== 'open') {
        return interaction.reply({
            content: "⚠️ This ticket cannot be claimed right now.",
            ephemeral: true
        });
    }

    if (ticketData.claimedBy) {
        return interaction.reply({
            content: "⚠️ **Notice**\n> This ticket has already been claimed by a team member.",
            ephemeral: true
        });
    }

    // 3. Prevent Double-Click (In-memory lock)
    if (claimLocks.has(message.id)) {
        return interaction.reply({
            content: "⚠️ This ticket has already been claimed by a team member.",
            ephemeral: true
        });
    }
    
    claimLocks.set(message.id, user.id);

    try {
        await interaction.deferReply({ ephemeral: true });

        // 4. Update the Button (Disable it)
        const components = JSON.parse(JSON.stringify(message.components));
        let found = false;

        for (const row of components) {
            // Handle V2 Containers (Type 17)
            if (row.type === 17) {
                for (const item of (row.components || [])) {
                    if (item.accessory && item.accessory.custom_id === 'staffButton') {
                        item.accessory.disabled = true;
                        found = true;
                    }
                }
            }
            // Handle Standard ActionRows (Type 1)
            if (row.type === 1) {
                for (const btn of (row.components || [])) {
                    if (btn.custom_id === 'staffButton') {
                        btn.disabled = true;
                        found = true;
                    }
                }
            }
        }

        if (found) {
            await message.edit({
                content: null,
                components: components,
                flags: MessageFlags.IsComponentsV2
            });
        }

        // 5. Database & Points
        const totalPoints = await PointsManager.addPoints(user.id, 1, client, user.id, interaction.guildId);
        await Ticket.updateOne(
            { channelId: channel.id },
            { claimedBy: user.id }
        );

        // 6. Channel Rename (skip if rate-limited)
        const safeUsername = user.username.toLowerCase().replace(/[^a-z0-9]/g, "-");
        safeRename(channel, `claimed-by-${safeUsername}`);

        // 7. Success Message (V2 Container)
        const successCard = new ContainerBuilder()
            .setAccentColor(0x2b2d31)
            .addTextDisplayComponents((td) =>
                td.setContent(
                    `### ✅ Ticket Claimed Successfully\n` +
                    `This ticket has been claimed by a support team member.\n\n` +
                    `╭─────────────────────╮\n` +
                    `│ **👤 Staff:** ${user}\n` +
                    `│ **📊 Total Points:** \`${totalPoints}\`\n` +
                    `│ **⏰ Claimed At:** <t:${Math.floor(Date.now() / 1000)}:R>\n` +
                    `╰─────────────────────╯`
                )
            );

        await Promise.all([
            channel.send({
                components: [successCard],
                flags: MessageFlags.IsComponentsV2
            }),
            interaction.editReply({
                content: "✅ **Done!**\n> You have claimed this ticket.\n> A point has been added to your score 🎯"
            })
        ]);

    } catch (error) {
        console.error("Claim button error:", error);
        const method = interaction.deferred ? "editReply" : "reply";
        await interaction[method]({
            content: "❌ A system error occurred while claiming the ticket.",
            ephemeral: true
        }).catch(() => null);
    } finally {
        claimLocks.delete(message.id);
    }
};
