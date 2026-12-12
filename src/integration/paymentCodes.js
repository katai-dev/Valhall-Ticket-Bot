const crypto = require('node:crypto');
const { EmbedBuilder } = require('discord.js');
const PaymentCodeWindow = require('../database/models/PaymentCodeWindow');
const GuildSettings = require('../database/models/GuildSettings');

let cachedWindow = null;
let cachedCode = null;
let rotationTimer = null;
let rotationPromise = null;
let boardChannel = null;
let boardMessage = null;
let boardState = null;
let boardUpdatePromise = null;
let startupClearPromise = Promise.resolve();
let lastBoardErrorLogAt = 0;
const BOARD_MARKER = 'valhalla-payment-code-board';

function isRateLimitError(error) {
    return error?.status === 429
        || error?.httpStatus === 429
        || error?.name?.startsWith('RateLimitError');
}

function hashCode(windowId, code) {
    return crypto.createHmac('sha256', process.env.INTEGRATION_SHARED_SECRET)
        .update(`payment-code\n${windowId}\n${code}`).digest('hex');
}

async function rotate() {
    const windowId = Math.floor(Date.now() / 60_000);
    if (cachedWindow === windowId && cachedCode) return;
    if (rotationPromise) return rotationPromise;
    rotationPromise = (async () => {
        const existing = await PaymentCodeWindow.findById(windowId).lean();
        if (existing?.consumed) {
            cachedWindow = windowId;
            cachedCode = null;
            return;
        }
        const code = String(crypto.randomInt(10_000_000, 100_000_000));
        const codeHash = hashCode(windowId, code);
        await PaymentCodeWindow.findOneAndUpdate(
            { _id: windowId },
            { $set: { codeHash, consumed: false, consumedAt: null, expiresAt: new Date((windowId + 1) * 60_000) } },
            { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
        );
        cachedWindow = windowId;
        cachedCode = code;
    })();
    try { await rotationPromise; } finally { rotationPromise = null; }
}

async function getCurrentCode() {
    await startupClearPromise;
    const windowId = Math.floor(Date.now() / 60_000);
    if (cachedWindow !== windowId || !cachedCode) await rotate();
    const row = await PaymentCodeWindow.findById(windowId).lean();
    if (!row || row.consumed || new Date(row.expiresAt).getTime() <= Date.now()) return null;
    return cachedCode;
}

async function getBoardMessage(client) {
    const guildId = process.env.GUILD_ID;
    const settings = guildId ? await GuildSettings.findOne({ guildId }) : null;
    const ticketSettings = settings?.modules?.get('tickets');
    const channelId = ticketSettings?.paymentCodeChannel || process.env.PAYMENT_CODE_CHANNEL_ID;
    if (!channelId) throw new Error('PAYMENT_CODE_CHANNEL_ID is required for the payment code board.');
    if (boardChannel?.id === channelId && boardMessage) return { channel: boardChannel, message: boardMessage };

    const channel = await client.channels.fetch(channelId);
    if (!channel?.isTextBased?.() || !channel.messages) throw new Error('PAYMENT_CODE_CHANNEL_ID must refer to a text channel the bot can access.');
    boardChannel = channel;
    boardMessage = null;
    boardState = null;

    const recent = await channel.messages.fetch({ limit: 50 });
    boardMessage = recent.find((message) => message.author?.id === client.user.id
        && message.embeds?.some((embed) => embed.footer?.text === BOARD_MARKER)) || null;
    return { channel, message: boardMessage };
}

async function refreshPaymentCodeBoard(client) {
    if (boardUpdatePromise) return boardUpdatePromise;
    boardUpdatePromise = (async () => {
        const windowId = Math.floor(Date.now() / 60_000);
        const code = await getCurrentCode();
        const state = `${windowId}:${code || 'used'}`;
        if (state === boardState && boardMessage) return;

        const { channel, message } = await getBoardMessage(client);
        const expiresAt = new Date((windowId + 1) * 60_000);
        const embed = new EmbedBuilder()
            .setColor(code ? 0x2ecc71 : 0xe74c3c)
            .setTitle('Valhalla Payment Confirmation Code')
            .setDescription(code
                ? `\`\`\`${code}\`\`\`\nThis code expires <t:${Math.floor(expiresAt.getTime() / 1000)}:R>. It authorizes one staff action.`
                : 'This minute’s code has already been used. The next code will appear when the minute changes.')
            .setFooter({ text: BOARD_MARKER })
            .setTimestamp(new Date());

        if (message) {
            try {
                boardMessage = await message.edit({ embeds: [embed], allowedMentions: { parse: [] } });
            } catch (error) {
                if (error?.code === 10008) {
                    boardMessage = null;
                } else if (isRateLimitError(error)) {
                    try {
                        await message.delete();
                    } catch (deleteError) {
                        if (deleteError?.code !== 10008) throw deleteError;
                    }
                    boardMessage = null;
                } else {
                    throw error;
                }
            }
        }
        if (!boardMessage) boardMessage = await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
        boardState = state;
    })();
    try { await boardUpdatePromise; } finally { boardUpdatePromise = null; }
}

function startRotation(client) {
    if (rotationTimer) return;
    // Discard any code/hash left by the previous bot process before making a
    // fresh code for this process. The current window is recreated immediately.
    startupClearPromise = PaymentCodeWindow.deleteMany({}).then(() => {
        client.logger?.info?.('Cleared persisted payment-code windows at startup.');
    });
    const refresh = async () => {
        try {
            await startupClearPromise;
            await rotate();
            await refreshPaymentCodeBoard(client);
        } catch (error) {
            if (Date.now() - lastBoardErrorLogAt >= 60_000) {
                lastBoardErrorLogAt = Date.now();
                client.logger?.error?.(`Payment code board update failed: ${error?.message || 'unknown error'}`);
            }
        }
    };
    refresh();
    rotationTimer = setInterval(refresh, 5000);
    rotationTimer.unref?.();
}

async function validateCode(code) {
    await startupClearPromise;
    if (!/^\d{8}$/.test(code)) return null;
    const windowId = Math.floor(Date.now() / 60_000);
    if (cachedWindow !== windowId || !cachedCode) await rotate();
    const row = await PaymentCodeWindow.findById(windowId).lean();
    if (!row || row.consumed || new Date(row.expiresAt).getTime() <= Date.now()) return null;
    const expected = Buffer.from(row.codeHash, 'hex');
    const supplied = Buffer.from(hashCode(windowId, code), 'hex');
    if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) return null;
    return windowId;
}

module.exports = { getCurrentCode, startRotation, validateCode, refreshPaymentCodeBoard };
