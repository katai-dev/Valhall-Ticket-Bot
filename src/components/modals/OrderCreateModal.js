const Modal = require('../../structures/Modal');
const website = require('../../integration/websiteClient');
const { createOrderTicket } = require('../../utils/createTicketFromModal');
const Ticket = require('../../database/models/Ticket');
const IntegrationTicketLock = require('../../database/models/IntegrationTicketLock');

module.exports = new Modal({
    customId: /^order_create:/,
    run: async (client, interaction) => {
        const [, ownerId] = interaction.customId.split(':');
        if (interaction.user.id !== ownerId) return interaction.reply({ content: 'This order form belongs to another user.', ephemeral: true });
        const planId = interaction.fields.getStringSelectValues('plan')[0];
        const email = interaction.fields.getTextInputValue('email').trim();
        const qtyRaw = interaction.fields.getTextInputValue('qty').trim();
        const paymentMethod = interaction.fields.getTextInputValue('paymentMethod').trim();
        if (!planId) return interaction.reply({ content: 'Select an item and model before submitting.', ephemeral: true });
        if (!/^\S+@\S+\.\S+$/.test(email)) return interaction.reply({ content: 'Enter a valid email address.', ephemeral: true });
        if (!/^\d+$/.test(qtyRaw) || Number(qtyRaw) < 1 || Number(qtyRaw) > 10) return interaction.reply({ content: 'Quantity must be a whole number from 1 to 10.', ephemeral: true });
        if (!interaction.guildId) return interaction.reply({ content: 'Orders can only be placed from the Valhalla server.', ephemeral: true });
        await interaction.deferReply({ ephemeral: true });
        let createdOrder = null;
        try {
            const created = await website.createOrder({
                discordUserId: interaction.user.id,
                email,
                planId,
                qty: Number(qtyRaw),
                ...(paymentMethod ? { paymentMethod } : {}),
                idempotencyKey: interaction.id
            });
            const order = created.order;
            createdOrder = order;
            let ticket = await Ticket.findOne({ websiteOrderId: order.no });
            if (!ticket) {
                try {
                    await IntegrationTicketLock.create({ _id: order.no, lockedAt: new Date(), expiresAt: new Date(Date.now() + 24 * 60 * 60_000) });
                } catch (error) {
                    if (error.code === 11000) throw new Error('ticket_creation_in_progress');
                    throw error;
                }
                try {
                    ticket = await createOrderTicket(client, {
                        orderNo: order.no,
                        discordUserId: interaction.user.id,
                        websiteUserId: created.websiteUserId || null,
                        guildId: interaction.guildId,
                        subject: `Order ${order.no}`,
                        description: order.items.map((item) => `${item.qty} × ${item.productName} — ${item.planName}`).join('\n')
                    });
                } finally {
                    await IntegrationTicketLock.deleteOne({ _id: order.no });
                }
            }
            await interaction.editReply(`✅ Website order **${order.no}** created for **${(order.totalCents / 100).toFixed(2)} ${order.currency}**. Your order ticket is <#${ticket.channelId}>.`);
        } catch (error) {
            const msg = createdOrder && error.message?.includes('ticket_creation_in_progress')
                ? 'Your order was created, but its ticket is already being opened. Please check again in a moment.'
                : createdOrder
                    ? `Website order **${createdOrder.no}** was created, but the ticket could not be opened right now. Sign in to the Website with this Discord account and retry from the order page.`
                    : 'Order creation failed or the Website is temporarily unavailable. Please try again; repeated submissions are protected against duplicate orders.';
            await interaction.editReply(msg);
        }
    }
});
