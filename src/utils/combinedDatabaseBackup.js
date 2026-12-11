const fs = require('node:fs/promises');
const path = require('node:path');
const { gzipSync } = require('node:zlib');
const website = require('../integration/websiteClient');

function octal(value, width) {
    return `${Math.trunc(value).toString(8).padStart(width - 1, '0')}\0`;
}

function tarEntry(name, content, modifiedAt) {
    const header = Buffer.alloc(512, 0);
    header.write(name, 0, 100, 'utf8');
    header.write(octal(0o600, 8), 100, 8, 'ascii');
    header.write(octal(0, 8), 108, 8, 'ascii');
    header.write(octal(0, 8), 116, 8, 'ascii');
    header.write(octal(content.length, 12), 124, 12, 'ascii');
    header.write(octal(Math.floor(modifiedAt.getTime() / 1000), 12), 136, 12, 'ascii');
    header.fill(0x20, 148, 156);
    header[156] = '0'.charCodeAt(0);
    header.write('ustar\0', 257, 6, 'ascii');
    header.write('00', 263, 2, 'ascii');
    const checksum = header.reduce((sum, byte) => sum + byte, 0);
    header.write(`${checksum.toString(8).padStart(6, '0')}\0 `, 148, 8, 'ascii');
    const padding = Buffer.alloc((512 - (content.length % 512)) % 512, 0);
    return Buffer.concat([header, content, padding]);
}

function createTarGzip(entries, modifiedAt) {
    const end = Buffer.alloc(1024, 0);
    const tar = Buffer.concat([
        ...entries.map((entry) => tarEntry(entry.name, entry.content, modifiedAt)),
        end
    ]);
    return gzipSync(tar, { level: 9 });
}

async function createBotDatabaseSnapshot(client, createdAt) {
    const connection = client.db?.connection;
    const db = connection?.db;
    if (!db || connection.readyState !== 1) throw new Error('Bot database is not connected.');

    const collections = (await db.collections()).slice().sort((a, b) => a.collectionName.localeCompare(b.collectionName));
    const data = {};
    const counts = {};
    for (const collection of collections) {
        const documents = await collection.find({}).toArray();
        data[collection.collectionName] = documents;
        counts[collection.collectionName] = documents.length;
    }
    return gzipSync(Buffer.from(JSON.stringify({
        meta: {
            app: 'valhalla-ticketsystem',
            database: db.databaseName,
            createdAt: createdAt.toISOString(),
            collections: counts
        },
        data
    }), 'utf8'), { level: 9 });
}

async function createCombinedDatabaseBackup(client) {
    const createdAt = new Date();
    // Obtain the Dashboard copy through its signed integration API. This lets
    // the two services stay on separate MongoDB clusters.
    const [dashboardBackup, botBackup] = await Promise.all([
        website.getDashboardBackup(),
        createBotDatabaseSnapshot(client, createdAt)
    ]);
    const archive = createTarGzip([
        { name: 'dashboard.json.gz', content: dashboardBackup },
        { name: 'bot.json.gz', content: botBackup }
    ], createdAt);
    const dir = path.resolve(process.env.COMBINED_BACKUP_DIR || './backups');
    const stamp = createdAt.toISOString().replace(/[:.]/g, '-');
    const filename = `valhalla-full-${stamp}.tar.gz`;
    const file = path.join(dir, filename);
    const temporaryFile = `${file}.tmp`;
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(temporaryFile, archive, { mode: 0o600 });
    await fs.rename(temporaryFile, file);
    return { file, filename, bytes: archive.length };
}

module.exports = { createCombinedDatabaseBackup };
