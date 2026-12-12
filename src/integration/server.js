const http = require('node:http');
const crypto = require('node:crypto');
const Ticket = require('../database/models/Ticket');
const IntegrationNonce = require('../database/models/IntegrationNonce');
const IntegrationTicketLock = require('../database/models/IntegrationTicketLock');
const { createOrderTicket } = require('../utils/createTicketFromModal');
const { startRotation } = require('./paymentCodes');
const { logFinanceAction } = require('./financeAudit');

const attemptBuckets = new Map();
function safeEqualHex(a, b) {
    const left = Buffer.from(a, 'hex');
    const right = Buffer.from(b, 'hex');
    return left.length === right.length && crypto.timingSafeEqual(left, right);
}
function signature(method, path, body, timestamp, nonce) {
    const hash = crypto.createHash('sha256').update(body).digest('hex');
    return crypto.createHmac('sha256', process.env.INTEGRATION_SHARED_SECRET)
        .update(`${timestamp}\n${nonce}\n${method}\n${path}\n${hash}`).digest('hex');
}
function response(res, status, value) {
    const body = JSON.stringify(value);
    res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body), 'cache-control': 'no-store' });
    res.end(body);
}
function ticketDto(ticket, guildId) {
    return {
        websiteOrderId: ticket.websiteOrderId,
        discordUserId: ticket.userId,
        guildId: ticket.guildId || guildId,
        channelId: ticket.channelId,
        channelUrl: ticket.channelUrl || `https://discord.com/channels/${ticket.guildId || guildId}/${ticket.channelId}`,
        status: ticket.status,
        createdAt: ticket.createdAt,
        closedAt: ticket.closedAt || null
    };
}

async function authenticate(req, body) {
    const timestamp = req.headers['x-valhalla-timestamp'] || '';
    const nonce = req.headers['x-valhalla-nonce'] || '';
    const supplied = req.headers['x-valhalla-signature'] || '';
    if (!/^\d{13}$/.test(timestamp) || Math.abs(Date.now() - Number(timestamp)) > 30000 || !/^[A-Za-z0-9_-]{20,100}$/.test(nonce) || !/^[a-f0-9]{64}$/i.test(supplied)) return false;
    const expected = signature(req.method, req.url, body, timestamp, nonce);
    if (!safeEqualHex(expected, supplied)) return false;
    try {
        await IntegrationNonce.create({ nonce, expiresAt: new Date(Date.now() + 5 * 60_000) });
        return true;
    } catch (error) {
        if (error.code === 11000) return false;
        throw error;
    }
}

function startIntegrationServer(client) {
    if (!process.env.INTEGRATION_SHARED_SECRET || process.env.INTEGRATION_SHARED_SECRET.length < 48) throw new Error('INTEGRATION_SHARED_SECRET must contain at least 48 characters.');
    if (!/^\d{16,22}$/.test(process.env.FINANCE_LOG_CHANNEL_ID || '')) throw new Error('FINANCE_LOG_CHANNEL_ID must be a Discord channel ID.');
    startRotation(client);
    const server = http.createServer(async (req, res) => {
        const ip = req.socket.remoteAddress || 'unknown';
        const bucket = attemptBuckets.get(ip) || { count: 0, start: Date.now() };
        if (Date.now() - bucket.start > 60_000) { bucket.count = 0; bucket.start = Date.now(); }
        bucket.count++;
        attemptBuckets.set(ip, bucket);
        if (bucket.count > 120) return response(res, 429, { error: 'rate_limited' });

        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
            size += chunk.length;
            if (size > 32768) return response(res, 413, { error: 'payload_too_large' });
            chunks.push(chunk);
        }
        const raw = Buffer.concat(chunks);
        try {
            if (!await authenticate(req, raw)) return response(res, 401, { error: 'integration_auth_failed' });
            const url = new URL(req.url, 'http://localhost');
            const guildId = process.env.GUILD_ID;
            if (!guildId || !client.db?.connection?.readyState) return response(res, 503, { error: 'bot_not_ready' });

            if (req.method === 'GET' && /^\/internal\/v1\/tickets\/VH-\d{4,8}$/.test(url.pathname)) {
                const no = url.pathname.split('/').pop();
                const ticket = await Ticket.findOne({ websiteOrderId: no }).lean();
                return response(res, 200, { ticket: ticket ? ticketDto(ticket, guildId) : null });
            }
            if (req.method === 'POST' && url.pathname === '/internal/v1/tickets/statuses') {
                let input;
                try { input = JSON.parse(raw.toString('utf8')); } catch { return response(res, 400, { error: 'invalid_json' }); }
                if (!input || !Array.isArray(input.orderNos) || input.orderNos.length > 200 || input.orderNos.some((no) => typeof no !== 'string' || !/^VH-\d{4,8}$/.test(no))) return response(res, 400, { error: 'invalid_order_numbers' });
                const orderNos = [...new Set(input.orderNos)];
                const tickets = orderNos.length ? await Ticket.find({ websiteOrderId: { $in: orderNos } }).lean() : [];
                return response(res, 200, { tickets: tickets.map((ticket) => ticketDto(ticket, guildId)) });
            }
            if (req.method === 'POST' && url.pathname === '/internal/v1/finance-log') {
                let input;
                try { input = JSON.parse(raw.toString('utf8')); } catch { return response(res, 400, { error: 'invalid_json' }); }
                const allowedActions = ['payment_marked_paid', 'keys_released'];
                if (!input || !/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(input.eventId) || !allowedActions.includes(input.action) || !/^VH-\d{4,8}$/.test(input.orderNo) || !['dashboard', 'bot'].includes(input.source) || typeof input.actor !== 'string' || !input.actor.trim() || input.actor.length > 100) return response(res, 400, { error: 'invalid_finance_audit' });
                await logFinanceAction(client, input);
                return response(res, 200, { logged: true, eventId: input.eventId });
            }
            if (req.method === 'POST' && url.pathname === '/internal/v1/tickets') {
                let input;
                try { input = JSON.parse(raw.toString('utf8')); } catch { return response(res, 400, { error: 'invalid_json' }); }
                if (!input || !/^VH-\d{4,8}$/.test(input.orderNo) || !/^\d{16,22}$/.test(input.discordUserId) || (input.websiteUserId != null && !/^[a-f\d]{24}$/i.test(input.websiteUserId)) || typeof input.subject !== 'string' || typeof input.description !== 'string') return response(res, 400, { error: 'invalid_ticket_request' });
                const prior = await Ticket.findOne({ websiteOrderId: input.orderNo }).lean();
                if (prior) return response(res, 200, { ticket: ticketDto(prior, guildId), alreadyExists: true });
                const guild = await client.guilds.fetch(guildId);
                const member = await guild.members.fetch(input.discordUserId).catch(() => null);
                if (!member) return response(res, 409, { error: 'discord_user_not_in_guild' });
                // Recover the narrow crash window after channel creation but before ticket persistence.
                const marker = `website-order:${input.orderNo}`;
                const channels = await guild.channels.fetch();
                // Discord's guild channel fetch may include null entries when a
                // channel was deleted while the cache/fetch result was being built.
                const marked = channels.find((channel) => channel?.topic === marker);
                if (marked) {
                    const recovered = await Ticket.create({
                        ticketNumber: Number(/ticket-(\d+)/.exec(marked.name)?.[1] || 0),
                        userId: input.discordUserId,
                        guildId,
                        websiteOrderId: input.orderNo,
                        websiteUserId: input.websiteUserId,
                        channelId: marked.id,
                        channelUrl: `https://discord.com/channels/${guildId}/${marked.id}`,
                        category: 'order', subject: input.subject, description: input.description, status: 'open'
                    });
                    await IntegrationTicketLock.deleteOne({ _id: input.orderNo });
                    return response(res, 200, { ticket: ticketDto(recovered, guildId), alreadyExists: true });
                }
                const now = new Date();
                try {
                    await IntegrationTicketLock.create({ _id: input.orderNo, lockedAt: now, expiresAt: new Date(now.getTime() + 24 * 60 * 60_000) });
                } catch (error) {
                    if (error.code !== 11000) throw error;
                    const lock = await IntegrationTicketLock.findById(input.orderNo).lean();
                    if (!lock || now.getTime() - new Date(lock.lockedAt).getTime() < 5 * 60_000) return response(res, 409, { error: 'ticket_creation_in_progress' });
                    const claimed = await IntegrationTicketLock.updateOne({ _id: input.orderNo, lockedAt: lock.lockedAt }, { $set: { lockedAt: now, expiresAt: new Date(now.getTime() + 24 * 60 * 60_000) } });
                    if (!claimed.modifiedCount) return response(res, 409, { error: 'ticket_creation_in_progress' });
                }
                try {
                    const created = await createOrderTicket(client, { ...input, guildId });
                    await IntegrationTicketLock.deleteOne({ _id: input.orderNo });
                    return response(res, 201, { ticket: ticketDto(created, guildId), alreadyExists: false });
                } catch (error) {
                    const saved = await Ticket.findOne({ websiteOrderId: input.orderNo }).lean();
                    await IntegrationTicketLock.deleteOne({ _id: input.orderNo });
                    if (saved) return response(res, 200, { ticket: ticketDto(saved, guildId), alreadyExists: true });
                    throw error;
                }
            }
            return response(res, 404, { error: 'not_found' });
        } catch (error) {
            // Keep responses generic; no request credentials or payment codes are logged.
            client.logger?.error?.(`Integration request failed: ${error?.message || 'unknown error'}`);
            return response(res, 503, { error: 'integration_unavailable' });
        }
    });
    const host = process.env.INTEGRATION_HTTP_HOST || '127.0.0.1';
    const port = Number(process.env.INTEGRATION_HTTP_PORT || 3101);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('INTEGRATION_HTTP_PORT must be a valid TCP port.');
    server.listen(port, host, () => client.logger?.info?.(`Private integration listener ready on ${host}:${port}`));
    server.on('error', (error) => client.logger?.error?.(`Integration listener failed: ${error.message}`));
    client.integrationServer = server;
    return server;
}

module.exports = { startIntegrationServer };
