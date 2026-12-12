const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const FinanceAuditEvent = require('../src/database/models/FinanceAuditEvent');
const { logFinanceAction } = require('../src/integration/financeAudit');

test('finance audit retries and concurrent duplicate event IDs create one local and Discord audit', async (t) => {
    const mongod = await MongoMemoryServer.create();
    const auditDir = await fs.mkdtemp(path.join(os.tmpdir(), 'valhalla-finance-audit-'));
    const previousDir = process.env.FINANCE_AUDIT_DIR;
    const previousChannel = process.env.FINANCE_LOG_CHANNEL_ID;
    process.env.FINANCE_AUDIT_DIR = auditDir;
    process.env.FINANCE_LOG_CHANNEL_ID = '123456789012345678';
    await mongoose.connect(mongod.getUri(), { dbName: 'finance_audit_test' });
    await FinanceAuditEvent.syncIndexes();

    t.after(async () => {
        await mongoose.disconnect();
        await mongod.stop();
        await fs.rm(auditDir, { recursive: true, force: true });
        if (previousDir === undefined) delete process.env.FINANCE_AUDIT_DIR;
        else process.env.FINANCE_AUDIT_DIR = previousDir;
        if (previousChannel === undefined) delete process.env.FINANCE_LOG_CHANNEL_ID;
        else process.env.FINANCE_LOG_CHANNEL_ID = previousChannel;
    });

    const eventId = '1c2d8f44-f765-4b59-84c2-4cbd412fd3ac';
    const sentMessages = [];
    let unblockSend;
    const sendGate = new Promise((resolve) => { unblockSend = resolve; });
    let firstSend = true;
    const channel = {
        isTextBased: () => true,
        messages: { fetch: async () => sentMessages },
        send: async (payload) => {
            if (firstSend) {
                firstSend = false;
                await sendGate;
            }
            const embed = payload.embeds[0].toJSON();
            const message = { id: `message-${sentMessages.length + 1}`, author: { id: 'bot-id' }, embeds: [embed] };
            sentMessages.push(message);
            return message;
        }
    };
    const client = {
        user: { id: 'bot-id' },
        channels: { cache: new Map([[process.env.FINANCE_LOG_CHANNEL_ID, channel]]), fetch: async () => channel },
        logger: { info() {} }
    };
    const input = {
        eventId,
        source: 'bot',
        action: 'payment_marked_paid',
        orderNo: 'VH-1234',
        actor: 'staff-123'
    };

    const first = logFinanceAction(client, input);
    await new Promise((resolve) => setImmediate(resolve));
    await assert.rejects(logFinanceAction(client, input), /already being processed/);
    unblockSend();
    await first;
    await logFinanceAction(client, input);

    assert.equal(sentMessages.length, 1, 'only one Discord finance entry is sent');
    assert.equal(sentMessages[0].embeds[0].fields.find((field) => field.name === 'Audit ID').value, eventId);
    const localLines = (await fs.readFile(path.join(auditDir, 'finance-audit.jsonl'), 'utf8')).trim().split('\n');
    assert.equal(localLines.length, 1, 'only one local finance entry is written');
    assert.equal(JSON.parse(localLines[0]).eventId, eventId);
    const event = await FinanceAuditEvent.findOne({ eventId }).lean();
    assert.equal(event.status, 'complete');
    assert.equal(event.discordMessageId, 'message-1');
});
