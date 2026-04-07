const {
    ContainerBuilder,
    TextDisplayBuilder,
    SectionBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags
} = require("discord.js");
const PointsManager = require("../../database/Functions/PointsManager");
const config = require("../../config.json");
const Ticket = require("../../models/Ticket");

// Configuration
const CONFIG = {
    ALLOWED_ROLES: config.staffRoles || [
        "1473589708369170453",
        "1382774902402322472",
        "1412379510619246674",
    ],
    COLORS: {
        SUCCESS: 0x2ecc71,
        ERROR: 0xe74c3c,
    },
    MESSAGES: {
        NO_PERMISSION:
            "⛔ **عذراً!**\n> الرجاء انتظار الدعم الفني للرد على تذكرتك\n> شكراً لصبرك 💙",
        ALREADY_CLAIMED:
            "⚠️ **تنبيه**\n> تم استلام هذه التذكرة مسبقاً من قبل أحد أعضاء الفريق",
        CLAIM_SUCCESS:
            "✅ **تم بنجاح!**\n> لقد قمت باستلام التذكرة\n> تم إضافة نقطة إلى رصيدك 🎯",
        ERROR_TITLE: "❌ حدث خطأ في النظام",
        ERROR_DESC: "لا يمكن استلام هذه التذكرة حالياً",
    },
    MAX_CHANNEL_NAME_LENGTH: 100,
};

// ✅ In-memory lock map per message
const claimLocks = new Map();

// Utility Functions
const TicketUtils = {
    hasRequiredRole: (member, allowedRoles) =>
        member.roles.cache.some((role) => allowedRoles.includes(role.id)),

    isButtonDisabled: (message) =>
        message.components?.[0]?.components?.[0]?.data?.disabled ?? false,

    createDisabledButton: () =>
        new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setLabel("استلام التذكرة (Claim)")
                .setCustomId("staffButton")
                .setStyle(ButtonStyle.Primary)
                .setDisabled(true),
            new ButtonBuilder()
                .setLabel("إغلاق التذكرة (Close)")
                .setCustomId("ticket_close")
                .setStyle(ButtonStyle.Danger),
        ),

    createClaimContainer: (user, totalPoints) =>
        new ContainerBuilder()
            .setAccentColor(CONFIG.COLORS.SUCCESS)
            .addTextDisplayComponents((text) => text.setContent(`✅ **تم استلام التذكرة بنجاح**\n> تم استلام هذه التذكرة من قبل فريق الدعم الفني\n> سيتم الرد عليك في أقرب وقت ممكن\n\n╭─────────────────────╮\n│ **👤 الأداري:** <@${user.id}>\n│ **📊 إجمالي النقاط:** \`${totalPoints}\` نقطة\n│ **⏰ وقت الاستلام:** <t:${Math.floor(Date.now() / 1000)}:R>\n╰─────────────────────╯`)
            ),

    sanitizeChannelName: (username) =>
        `claimed-by-${username}`
            .toLowerCase()
            .replace(/[^a-z0-9-_]/g, "-")
            .slice(0, CONFIG.MAX_CHANNEL_NAME_LENGTH),

    async renameChannel(channel, username) {
        try {
            await channel.setName(this.sanitizeChannelName(username));
        } catch (err) {
            console.error("Failed to rename channel:", err);
        }
    },
};

// Main Component
module.exports = {
    customId: "staffButton",
    type: "button",
    
    execute: async (client, interaction) => {
        try {
            // check permissions
            if (
                !TicketUtils.hasRequiredRole(interaction.member, CONFIG.ALLOWED_ROLES)
            ) {
                return await interaction.reply({
                    content: CONFIG.MESSAGES.NO_PERMISSION,
                    ephemeral: true,
                });
            }

            // check if button is already claimed
            if (TicketUtils.isButtonDisabled(interaction.message)) {
                return await interaction.reply({
                    content: CONFIG.MESSAGES.ALREADY_CLAIMED,
                    ephemeral: true,
                });
            }

            // check if ticket is still open
            const ticketData = await Ticket.findOne({ channelId: interaction.channel.id });
            if (!ticketData || ticketData.status !== 'open') {
                return await interaction.reply({
                    content: "⚠️ لا يمكن استلام هذه التذكرة لأنها مغلقة.",
                    ephemeral: true,
                });
            }

            const messageId = interaction.message.id;

            // check in-memory lock first to prevent multiple claims before we can disable the button
            if (claimLocks.has(messageId)) {
                return await interaction.reply({
                    content: CONFIG.MESSAGES.ALREADY_CLAIMED,
                    ephemeral: true,
                });
            }

            // set lock immediately
            claimLocks.set(messageId, interaction.user.id);

            try {
                await interaction.deferReply({ ephemeral: true });

                // try to disable the button
                let editSuccess = false;
                try {
                    await interaction.message.edit({
                        components: [TicketUtils.createDisabledButton()],
                    });
                    editSuccess = true;
                } catch (editError) {
                    editSuccess = false;
                }

                if (!editSuccess) {
                    claimLocks.delete(messageId);
                    return await interaction.editReply({
                        content: CONFIG.MESSAGES.ALREADY_CLAIMED,
                    });
                }

                // ✅ Successfully claimed - add points
                const totalPoints = await PointsManager.addPoints(
                    interaction.user.id,
                    1,
                );

                await interaction.editReply({ content: CONFIG.MESSAGES.CLAIM_SUCCESS });

                // Send the Container V2 message
                const claimContainer = TicketUtils.createClaimContainer(
                    interaction.user,
                    totalPoints,
                );

                await Promise.all([
                    TicketUtils.renameChannel(
                        interaction.channel,
                        interaction.user.username,
                    ),
                    interaction.channel.send({ 
                        components: [claimContainer],
                        flags: MessageFlags.IsComponentsV2
                    }),
                ]);
            } finally {
                // release lock
                claimLocks.delete(messageId);
            }
        } catch (error) {
            console.error("Claim button error:", error);

            const replyMethod = interaction.deferred ? "editReply" : "reply";
            
            const errorContainer = new ContainerBuilder()
                .setAccentColor(CONFIG.COLORS.ERROR)
                .addTextDisplayComponents((text) => text.setContent(`### ${CONFIG.MESSAGES.ERROR_TITLE}\n${CONFIG.MESSAGES.ERROR_DESC}`));

            await interaction[replyMethod]({
                components: [errorContainer],
                flags: MessageFlags.IsComponentsV2,
                ephemeral: true,
            }).catch(()=>null);
        }
    },
};
