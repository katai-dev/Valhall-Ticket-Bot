const MessageCommand = require('../../../structures/MessageCommand');
const Ticket = require('../../../database/models/Ticket');
const PaymentCodeWindow = require('../../../database/models/PaymentCodeWindow');
const PaymentCodeAttempt = require('../../../database/models/PaymentCodeAttempt');
const PaymentStaff = require('../../../database/models/PaymentStaff');
const { validateCode, refreshPaymentCodeBoard } = require('../../../integration/paymentCodes');
const { releaseKeys, getOrderStatus } = require('../../../integration/websiteClient');
const { logFinanceAction } = require('../../../integration/financeAudit');

module.exports = new MessageCommand({
    name: 'release',
    description: 'Release keys for a paid Website order using the current staff code.',
    cooldown: 2,
    deleteCommand: true,
    run: async (client, message, args) => {
        const respond = (content) => message.channel.send({ content, allowedMentions: { parse: [] } });
        const authorized = await PaymentStaff.exists({ guildId: message.guild.id, discordUserId: message.author.id, active: true });
        if (!authorized) return respond('⛔ You are not authorized to release keys.');

        const orderNo = args.length === 2 ? args[0] : null;
        const code = args.length === 1 ? args[0] : args.length === 2 ? args[1] : '';
        if (args.length !== 1 && args.length !== 2) return respond('Usage: `$release [code]` in an order ticket or `$release [orderId] [code]` from any channel in this server.');
        const ticket = args.length === 2
            ? await Ticket.findOne({ websiteOrderId: orderNo, guildId: message.guild.id, category: 'order', status: 'open' })
            : await Ticket.findOne({ channelId: message.channel.id, guildId: message.guild.id, category: 'order', status: 'open' });
        if (!ticket?.websiteOrderId) return respond(args.length === 2
            ? `No open order ticket in this server is linked to **${orderNo}**.`
            : 'This must be an open order ticket linked to a Website order.');
        if (args.length === 2 && orderNo !== ticket.websiteOrderId) return respond('The supplied order number does not match its linked ticket.');
        const ticketChannelId = ticket.channelId;

        let currentOrder;
        try {
            currentOrder = (await getOrderStatus(ticket.websiteOrderId, { ticketChannelId })).order;
        } catch {
            return respond('Could not verify this order’s current status. No code was used; try again shortly.');
        }
        if (currentOrder.status === 'paid') return respond(`Order **${ticket.websiteOrderId}** has already been paid and its keys have already been released.`);
        if (currentOrder.status === 'pending') return respond(`Order **${ticket.websiteOrderId}** has not been marked paid yet. Confirm payment with \`$paid [code]\` first.`);
        if (currentOrder.status === 'paid_processing' && currentOrder.paymentProcessingAt && Date.now() - new Date(currentOrder.paymentProcessingAt).getTime() < 120_000) return respond(`Key release for order **${ticket.websiteOrderId}** is already in progress. Please check again shortly.`);
        if (!['paid_unreleased', 'paid_no_stock'].includes(currentOrder.status)) return respond(`Order **${ticket.websiteOrderId}** cannot release keys because its status is **${currentOrder.status}**.`);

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
        await refreshPaymentCodeBoard(client).catch(() => {});

        let audit;
        try {
            audit = await logFinanceAction(client, {
                source: 'bot', action: 'keys_released', orderNo: ticket.websiteOrderId,
                actor: `${message.author.tag} (${message.author.id})`
            });
        } catch (error) {
            await PaymentCodeWindow.updateOne({ _id: validWindow, consumed: true, consumedAt }, { $set: { consumed: false, consumedAt: null } });
            await refreshPaymentCodeBoard(client).catch(() => {});
            client.logger?.error?.(`Finance audit failed; key release was not processed: ${error?.message || 'unknown error'}`);
            return respond('⛔ Finance logging is unavailable. Key release was not processed and the code is available again; try again shortly.');
        }

        try {
            const result = await releaseKeys(ticket.websiteOrderId, {
                staffDiscordId: message.author.id,
                ticketChannelId,
                confirmationWindow: validWindow,
                auditId: audit.eventId
            });
            if (result.order.status === 'paid_processing') return respond(`Key release for order **${result.order.no}** is already in progress. Please check again shortly.`);
            if (result.order.status === 'paid') {
                return respond(`✅ Order **${result.order.no}** is fulfilled — **${result.order.keysReleased}/${result.order.keysRequired} keys released** and available in the customer’s Website account.`);
            }
            return respond(`⚠️ Order **${result.order.no}** is paid — **${result.order.keysReleased}/${result.order.keysRequired} keys released**. Add stock and run $release again with the next code.`);
        } catch {
            return respond('Key release could not be verified. Check the Website order, then retry with the next current code if it is still awaiting keys.');
        }
    }
});
