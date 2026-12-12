const Button = require('../../structures/Button');
const {
    ModalBuilder,
    LabelBuilder,
    ActionRowBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const { createTicketFromModal } = require('../../utils/createTicketFromModal');
const website = require('../../integration/websiteClient');
const { StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require('discord.js');

// Panel buttons that show a modal before creating ticket
const MODAL_CATEGORIES = ['contact', 'complaint'];

// Panel buttons that create ticket directly (no modal needed)
const DIRECT_CATEGORIES = ['support'];

const CATEGORY_LABELS = {
    order:    'Order',
    support:  'Support',
    contact:  'Contact',
    complaint: 'Complaint'
};

// Maps customId -> category key
const PANEL_MAP = {
    ticket_order:    'order',
    ticket_support:  'support',
    ticket_contact:  'contact',
    ticket_complaint: 'complaint'
};

// We create one handler per customId
// But GalaxyHandler loads by customId — so we export 5 handlers from 5 files.
// This file handles ALL panel buttons via a shared function.

function makePanelButton(customId) {
    const btn = new Button({ customId });

    btn.run = async (client, interaction) => {
        const category = PANEL_MAP[customId];
        if (!category) return;

        if (MODAL_CATEGORIES.includes(category)) {
            // Show intake modal
            const modal = new ModalBuilder()
                .setCustomId(`ticketform_${category}`)
                .setTitle(`🎫 Open Ticket — ${CATEGORY_LABELS[category]}`)
                .addComponents(
                    new ActionRowBuilder().addComponents(
                        new TextInputBuilder()
                            .setCustomId('subject')
                            .setLabel('Subject')
                            .setStyle(TextInputStyle.Short)
                            .setPlaceholder('e.g. Issue with...')
                            .setRequired(true)
                            .setMaxLength(100)
                    ),
                    new ActionRowBuilder().addComponents(
                        new TextInputBuilder()
                            .setCustomId('description')
                            .setLabel('Describe your issue')
                            .setStyle(TextInputStyle.Paragraph)
                            .setPlaceholder('Write the details here...')
                            .setRequired(true)
                            .setMaxLength(1000)
                    )
                );
            await interaction.showModal(modal);
        } else if (category === 'order') {
            try {
                const catalog = await website.getCatalog();
                const products = new Map((catalog.products || []).map((product) => [product.slug, product]));
                const plans = (catalog.plans || []).filter((plan) => products.has(plan.productSlug)).slice(0, 25);
                if (!plans.length) return interaction.reply({ content: 'There are no products available right now.', ephemeral: true });
                const modal = new ModalBuilder()
                    .setCustomId(`order_create:${interaction.user.id}`)
                    .setTitle('Create an order')
                    .addLabelComponents(
                        new LabelBuilder().setLabel('Item / model').setStringSelectMenuComponent(
                            new StringSelectMenuBuilder()
                                .setCustomId('plan')
                                .setPlaceholder('Choose a product and plan')
                                .addOptions(plans.map((plan) => {
                                    const product = products.get(plan.productSlug);
                                    return new StringSelectMenuOptionBuilder()
                                        .setLabel(`${product.name} — ${plan.name}`.slice(0, 100))
                                        .setDescription(`${(plan.priceCents / 100).toFixed(2)} ${plan.currency}`.slice(0, 100))
                                        .setValue(plan.id);
                                }))
                        ),
                        new LabelBuilder().setLabel('Email').setTextInputComponent(new TextInputBuilder().setCustomId('email').setStyle(TextInputStyle.Short).setPlaceholder('name@example.com').setRequired(true).setMaxLength(254)),
                        new LabelBuilder().setLabel('Quantity (1–10)').setTextInputComponent(new TextInputBuilder().setCustomId('qty').setStyle(TextInputStyle.Short).setPlaceholder('1').setRequired(true).setMaxLength(2)),
                        new LabelBuilder().setLabel('Payment method (optional)').setTextInputComponent(new TextInputBuilder().setCustomId('paymentMethod').setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(100))
                    );
                return interaction.showModal(modal);
            } catch {
                const message = { content: 'The Website catalog is temporarily unavailable. Please try again shortly.', ephemeral: true };
                return interaction.replied || interaction.deferred ? interaction.followUp(message) : interaction.reply(message);
            }
        } else {
            // Direct ticket creation (guide / verify)
            await createTicketFromModal(client, interaction, category, null, null);
        }
    };

    return btn;
}

module.exports = { makePanelButton, PANEL_MAP };
