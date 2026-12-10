const Modal = require('../../structures/Modal');
const { createTicketFromModal } = require('../../utils/createTicketFromModal');

// Handles all ticket intake modals: ticketform_contact, ticketform_complaint, ticketform_staffComplaint
module.exports = new Modal({
    customId: /^ticketform_/,  // matches any customId starting with "ticketform_"
    run: async (client, interaction) => {
        const category = interaction.customId.replace('ticketform_', '');
        const subject = interaction.fields.getTextInputValue('subject');
        const description = interaction.fields.getTextInputValue('description');
        await createTicketFromModal(client, interaction, category, subject, description);
    }
});
