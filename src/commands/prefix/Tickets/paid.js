const MessageCommand = require('../../../structures/MessageCommand');
const Ticket = require('../../../database/models/Ticket');
const PaymentCodeWindow = require('../../../database/models/PaymentCodeWindow');
const PaymentCodeAttempt = require('../../../database/models/PaymentCodeAttempt');
const { validateCode } = require('../../../integration/paymentCodes');
const { confirmPaid, getOrderStatus } = require('../../../integration/websiteClient');
const PaymentStaff = require('../../../database/models/PaymentStaff');
const { logFinanceAction } = require('../../../integration/financeAudit');

module.exports = new MessageCommand({
    name: 'paid',
    description: 'Confirm payment only; release keys separately with $release.',
    cooldown: 2,
    deleteCommand: true,
    run: async (client, message, args) => {
        // `$paid` is deleted before execution because its argument contains a
        // one-time secret. Replying to that deleted message sends a stale
        // Discord message reference, so post plain channel messages instead.
        const respond = (content) => message.channel.send({ content, allowedMentions: { parse: [] } });
        const authorized = await PaymentStaff.exists({ guildId: message.guild.id, discordUserId: message.author.id, active: true });
        if (!authorized) return respond('⛔ You are not authorized to confirm payments.');

        const requestedOrderNo = args.length === 2 ? args[0] : null;
        const code = args.length === 1 ? args[0] : args.length === 2 ? args[1] : '';
        if (args.length !== 1 && args.length !== 2) return respond('Usage: `$paid [code]` in an order ticket or `$paid [orderId] [code]` from any channel in this server.');
        const ticket = args.length === 2
            ? await Ticket.findOne({ websiteOrderId: requestedOrderNo, guildId: message.guild.id, category: 'order', status: 'open' })
            : await Ticket.findOne({ channelId: message.channel.id, guildId: message.guild.id, category: 'order', status: 'open' });
        if (!ticket?.websiteOrderId) return respond(args.length === 2
            ? `No open order ticket in this server is linked to **${requestedOrderNo}**.`
            : 'This must be an open order ticket linked to a Website order.');
        if (args.length === 2 && requestedOrderNo !== ticket.websiteOrderId) {
            return respond('The supplied order number does not match its linked ticket.');
        }
        const orderNo = ticket.websiteOrderId;
        const ticketChannelId = ticket.channelId;

        let currentOrder;
        try {
            currentOrder = (await getOrderStatus(orderNo, { ticketChannelId })).order;
        } catch {
            return respond('Could not verify this order’s current status. No code was used; try again shortly.');
        }
        if (currentOrder.status !== 'pending') {
            if (currentOrder.status === 'paid') return respond(`Order **${orderNo}** is already paid and its keys have already been released.`);
            if (['paid_unreleased', 'paid_processing', 'paid_no_stock'].includes(currentOrder.status)) return respond(`Order **${orderNo}** is already marked paid (status: **${currentOrder.status}**). Use \`$release [code]\` if its keys still need to be released.`);
            return respond(`Order **${orderNo}** cannot be marked paid because its status is **${currentOrder.status}**.`);
        }

        const windowId = Math.floor(Date.now() / 60_000);
        const attemptKey = `${windowId}:${message.author.id}`;
        const attempts = await PaymentCodeAttempt.findById(attemptKey).lean();
        if ((attempts?.count || 0) >= 5) return respond('Too many failed code attempts. Wait for the next minute.');
        const validWindow = await validateCode(code);
        if (validWindow === null) {
            await PaymentCodeAttempt.findOneAndUpdate({ _id: attemptKey }, { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((windowId + 2) * 60_000) } }, { upsert: true, new: true });
            return respond('The payment code is invalid, expired, or already used.');
        }
        if (validWindow !== Math.floor(Date.now() / 60_000)) return respond('The payment code expired. Use the current code for this minute.');

        const consumedAt = new Date();
        const consumed = await PaymentCodeWindow.findOneAndUpdate(
            { _id: validWindow, consumed: false, expiresAt: { $gt: new Date() } },
            { $set: { consumed: true, consumedAt } },
            { new: true }
        );
        if (!consumed) return respond('This confirmation code has already been used.');
        const { refreshPaymentCodeBoard } = require('../../../integration/paymentCodes');
        await refreshPaymentCodeBoard(client).catch(() => {});

        let audit;
        try {
            audit = await logFinanceAction(client, {
                source: 'bot', action: 'payment_marked_paid', orderNo,
                actor: `${message.author.tag} (${message.author.id})`
            });
        } catch (error) {
            await PaymentCodeWindow.updateOne({ _id: validWindow, consumed: true, consumedAt }, { $set: { consumed: false, consumedAt: null } });
            await refreshPaymentCodeBoard(client).catch(() => {});
            client.logger?.error?.(`Finance audit failed; payment was not processed: ${error?.message || 'unknown error'}`);
            return respond('⛔ Finance logging is unavailable. Payment was not processed and the code is available again; try again shortly.');
        }

        try {
            const result = await confirmPaid(orderNo, {
                staffDiscordId: message.author.id,
                ticketChannelId,
                confirmationWindow: validWindow,
                auditId: audit.eventId
            });
            return respond(`✅ Payment confirmed for **${result.order.no}**. Website status: **${result.order.status}**. Use \`$release [code]\` separately when you are ready to release keys.`);
        } catch {
            // Keep the one-use code consumed after an ambiguous network failure;
            // a later code can safely retry without replaying this confirmation.
            return respond(`Payment confirmation could not be verified. Audit ID: \`${audit.eventId}\`. Check the Website order before retrying.`);
        }
    }
});
