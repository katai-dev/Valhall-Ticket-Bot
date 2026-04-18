const {
    ContainerBuilder,
    MessageFlags,
    ButtonStyle,
    ButtonBuilder
} = require("discord.js");
const PointsManager = require("../../database/Functions/PointsManager");
const config = require("../../config");
const Ticket = require("../../models/Ticket");
const { safeRename } = require('../../utils/safeRename');

// In-memory lock map per message to prevent race conditions during claim
const claimLocks = new Map();

module.exports = {
    customId: "staffButton",
    type: "button",

    execute: async (client, interaction) => {
        const { member, channel, message, user } = interaction;

        // 1. Permission Check
        const allowedRoles = config.staffRoles || [];
        const isStaff = member.roles.cache.some(role => allowedRoles.includes(role.id));

        if (!isStaff) {
            return interaction.reply({
                content: "⛔ **عذراً!**\n> الرجاء انتظار الدعم الفني للرد على تذكرتك\n> شكراً لصبرك 💙",
                ephemeral: true
            });
        }

        // 2. Ticket Status Check
        const ticketData = await Ticket.findOne({ channelId: channel.id });
        if (!ticketData || ticketData.status !== 'open') {
            return interaction.reply({
                content: "⚠️ لا يمكن استلام هذه التذكرة حالياً.",
                ephemeral: true
            });
        }

        if (ticketData.claimedBy) {
            return interaction.reply({
                content: "⚠️ **تنبيه**\n> تم استلام هذه التذكرة مسبقاً من قبل أحد أعضاء الفريق",
                ephemeral: true
            });
        }

        // 3. Prevent Double-Click (In-memory lock)
        if (claimLocks.has(message.id)) {
            return interaction.reply({
                content: "⚠️ تم استلام هذه التذكرة مسبقاً من قبل أحد أعضاء الفريق",
                ephemeral: true
            });
        }
        
        claimLocks.set(message.id, user.id);

        try {
            await interaction.deferReply({ ephemeral: true });

            // 4. Update the Button (Disable it)
            // We clone the components and find the staffButton to disable it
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
                    content: null, // Clear legacy content to prevent V2 component conflict
                    components: components,
                    flags: MessageFlags.IsComponentsV2
                });
            }

            // 5. Database & Points
            const totalPoints = await PointsManager.addPoints(user.id, 1);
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
                        `### ✅ تم استلام التذكرة بنجاح\n` +
                        `تم استلام هذه التذكرة من قبل فريق الدعم الفني.\n\n` +
                        `╭─────────────────────╮\n` +
                        `│ **👤 الإداري:** ${user}\n` +
                        `│ **📊 إجمالي النقاط:** \`${totalPoints}\` نقطة\n` +
                        `│ **⏰ وقت الاستلام:** <t:${Math.floor(Date.now() / 1000)}:R>\n` +
                        `╰─────────────────────╯`
                    )
                );

            await Promise.all([
                channel.send({
                    components: [successCard],
                    flags: MessageFlags.IsComponentsV2
                }),
                interaction.editReply({
                    content: "✅ **تم بنجاح!**\n> لقد قمت باستلام التذكرة\n> تم إضافة نقطة إلى رصيدك 🎯"
                })
            ]);

        } catch (error) {
            console.error("Claim button error:", error);
            const method = interaction.deferred ? "editReply" : "reply";
            await interaction[method]({
                content: "❌ حدث خطأ في النظام أثناء استلام التذكرة.",
                ephemeral: true
            }).catch(() => null);
        } finally {
            claimLocks.delete(message.id);
        }
    },
};
