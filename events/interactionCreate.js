const {
    ModalBuilder,
    ActionRowBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const { createTicketFromModal } = require('../utils/createTicketFromModal');

// Maps panel button customIds → internal category keys
const PANEL_CATEGORIES = {
    ticket_guide: 'guide',
    ticket_contact: 'contact',
    ticket_verify: 'verify',
    ticket_complaint: 'complaint',
    ticket_staff_complaint: 'staffComplaint'
};

const CATEGORY_LABELS = {
    guide: 'الشرح',
    contact: 'التواصل',
    verify: 'التوثيق',
    complaint: 'الشكاوي',
    staffComplaint: 'الشكاوي الادارية'
};

module.exports = {
    name: 'interactionCreate',
    async execute(interaction, client) {

        // ── Slash Commands ──────────────────────────────────────────────────────
        if (interaction.isChatInputCommand()) {
            const command = client.commands.get(interaction.commandName);
            if (!command) return;
            try {
                await command.execute(interaction);
            } catch (error) {
                console.error(error);
                const method = interaction.deferred ? 'editReply' : 'reply';
                await interaction[method]({
                    content: '❌ حدث خطأ أثناء تنفيذ الأمر.',
                    ephemeral: true
                }).catch(() => null);
            }
            return;
        }

        // ── Modal Submissions ───────────────────────────────────────────────────
        if (interaction.isModalSubmit()) {
            if (interaction.customId.startsWith('ticketform_')) {
                const category = interaction.customId.replace('ticketform_', '');
                const subject = interaction.fields.getTextInputValue('subject');
                const description = interaction.fields.getTextInputValue('description');
                await createTicketFromModal(interaction, category, subject, description);
            }
            return;
        }

        // ── Buttons ─────────────────────────────────────────────────────────────
        if (interaction.isButton()) {
            const { customId } = interaction;

            // 1. Registered component buttons (Claim, Close, Open, Transcript, Delete, Rating)
            const component = client.collection?.components?.buttons?.get(customId);
            if (component) {
                try {
                    await component.execute(client, interaction);
                } catch (error) {
                    console.error('Component error:', error);
                    const method = interaction.deferred ? 'editReply' : 'reply';
                    await interaction[method]({
                        content: '❌ حدث خطأ أثناء تنفيذ هذا الزر!',
                        ephemeral: true
                    }).catch(() => null);
                }
                return;
            }

            // 2. Ticket panel buttons → show intake form modal
            const category = PANEL_CATEGORIES[customId];
            if (category == 'contact' || category == 'complaint' || category == 'staffComplaint') {
                // show modal for all categories except "guide" and "verify" which create tickets directly without extra info
                try {
                    const modal = new ModalBuilder()
                        .setCustomId(`ticketform_${category}`)
                        .setTitle(`🎫 فتح تذكرة — ${CATEGORY_LABELS[category]}`)
                        .addComponents(
                            new ActionRowBuilder().addComponents(
                                new TextInputBuilder()
                                    .setCustomId('subject')
                                    .setLabel('الموضوع')
                                    .setStyle(TextInputStyle.Short)
                                    .setPlaceholder('مثال: مشكلة في الدخول،عرض اقتراح...')
                                    .setRequired(true)
                                    .setMaxLength(100)
                            ),
                            new ActionRowBuilder().addComponents(
                                new TextInputBuilder()
                                    .setCustomId('description')
                                    .setLabel('اشرح طلبك أو مشكلتك')
                                    .setStyle(TextInputStyle.Paragraph)
                                    .setPlaceholder('اكتب تفاصيل طلبك هنا...')
                                    .setRequired(true)
                                    .setMaxLength(1000)
                            )
                        );
                    await interaction.showModal(modal);
                } catch (error) {
                    console.error('Modal show error:', error);
                    await interaction.reply({
                        content: '❌ حدث خطأ أثناء فتح النموذج.',
                        ephemeral: true
                    }).catch(() => null);
                }
                return;
            } else if (category) {
                // skip modal for "guide" and "verify" — create ticket directly with minimal info
                try {
                    await createTicketFromModal(interaction, category, null, null);
                } catch (error) {
                    console.error('Ticket creation error (no-modal):', error);
                    const method = interaction.deferred || interaction.replied ? 'editReply' : 'reply';
                    await interaction[method]({
                        content: '❌ حدث خطأ أثناء فتح التذكرة.',
                        ephemeral: true
                    }).catch(() => null);
                }
                return;
            }
            // Unknown button customId — not a panel button, ignore silently
        }
    }
};
