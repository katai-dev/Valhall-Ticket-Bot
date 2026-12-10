const Button = require('../../structures/Button');
const {
    ModalBuilder,
    ActionRowBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const { createTicketFromModal } = require('../../utils/createTicketFromModal');

// Panel buttons that show a modal before creating ticket
const MODAL_CATEGORIES = ['contact', 'complaint'];

// Panel buttons that create ticket directly (no modal needed)
const DIRECT_CATEGORIES = ['order', 'support'];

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
        } else {
            // Direct ticket creation (guide / verify)
            await createTicketFromModal(client, interaction, category, null, null);
        }
    };

    return btn;
}

module.exports = { makePanelButton, PANEL_MAP };
