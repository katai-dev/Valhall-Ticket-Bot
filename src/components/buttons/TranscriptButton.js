const Button = require('../../structures/Button');
const { PermissionFlagsBits, AttachmentBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, FileBuilder, MessageFlags } = require('discord.js');
const { createTranscript } = require('discord-html-transcripts');
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');
const os = require('os');
const Ticket = require('../../database/models/Ticket');

const { sendLog } = require('../../utils/ticketLogger');

function resolveChromeExecutable() {
    const configured = process.env.PUPPETEER_EXECUTABLE_PATH;
    if (configured) {
        if (!fs.existsSync(configured)) throw new Error('PUPPETEER_EXECUTABLE_PATH does not point to an existing browser executable.');
        return configured;
    }

    const bundled = puppeteer.executablePath();
    if (fs.existsSync(bundled)) return bundled;

    const browserNames = process.platform === 'win32'
        ? ['chrome.exe']
        : process.platform === 'darwin'
            ? ['Google Chrome', 'chrome']
            : ['google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser', 'chrome'];
    const directories = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
    for (const directory of directories) {
        for (const browserName of browserNames) {
            const candidate = path.join(directory, browserName);
            if (fs.existsSync(candidate)) return candidate;
        }
    }
    throw new Error('Chrome is unavailable. Install Puppeteer Chrome or set PUPPETEER_EXECUTABLE_PATH.');
}

module.exports = new Button({
    customId: 'ticket_transcript'
});

module.exports.run = async (client, interaction) => {

    // ── Ticket Settings from DB ───────────────────────────────────────
    const GuildSettings = client.db.model('GuildSettings');
    const _guildSettings = interaction?.guildId ? await GuildSettings.getOrCreate(interaction.guildId) : null;
    const config = _guildSettings?.modules?.get('tickets') ?? {};
    const ALLOWED_ROLES = config.staffRoles ?? [];
    // ─────────────────────────────────────────────────────────────────

        try {
            await interaction.deferUpdate();

            // Staff-only
            const ALLOWED_ROLES = config.staffRoles || [];
            const isStaff = interaction.member.roles.cache.some(role => ALLOWED_ROLES.includes(role.id))
                || interaction.member.permissions.has(PermissionFlagsBits.Administrator);

            if (!isStaff) return;

            // Check transcript channel is configured
            if (!config.transcriptChannel || config.transcriptChannel === 'CHANNEL_ID') return;

            const transcriptChannel = interaction.guild.channels.cache.get(config.transcriptChannel);
            if (!transcriptChannel) return;

            const ticketData = await Ticket.findOne({ channelId: interaction.channel.id });
            if (!ticketData) return;

            // ── Loading message ───────────────────────────────────────────────────────
            const loadingContainer = new ContainerBuilder()
                .setAccentColor(0x5865F2)
                .addTextDisplayComponents((td) =>
                    td.setContent('⏳ Transcript Saving...')
                );

            const loadingMessage = await interaction.channel.send({
                components: [loadingContainer],
                flags: MessageFlags.IsComponentsV2
            });

            // ── Step 1: Fetch all messages ────────────────────────────────────────────
            const allMessages = [];
            let lastId = null;

            while (true) {
                const options = { limit: 100 };
                if (lastId) options.before = lastId;

                const batch = await interaction.channel.messages.fetch(options);
                if (batch.size === 0) break;

                allMessages.push(...batch.values());
                lastId = batch.last().id;

                if (batch.size < 100) break;
            }

            // ── Step 2: Build per-user message count ─────────────────────────────────
            const userCounts = new Map();
            for (const msg of allMessages) {
                if (msg.author.bot) continue;
                const key = msg.author.id;
                userCounts.set(key, {
                    user: msg.author,
                    count: (userCounts.get(key)?.count ?? 0) + 1
                });
            }

            const participantLines = [...userCounts.values()]
                .sort((a, b) => b.count - a.count)
                .map(({ user, count }) => `> <@${user.id}> — **${count}** messages`)
                .join('\n');

            // ── Step 3: Polyfill V2 Components for Transcript ────────────────────────
            allMessages.reverse(); // discord-html-transcripts expects oldest first
            
            for (const msg of allMessages) {
                if (msg.flags && msg.flags.has && msg.flags.has(MessageFlags.IsComponentsV2)) {
                    let textFound = [];
                    for (const row of msg.components) {
                        if (row.type === 17) { // Container
                            for (const item of (row.components || [])) {
                                if (item.type === 18 && item.content) { // TextDisplay
                                    textFound.push(item.content);
                                }
                            }
                        }
                    }
                    if (textFound.length > 0) {
                        const fakeEmbed = {
                            data: {
                                color: 0x2b2d31,
                                description: textFound.join('\n')
                            },
                            type: 'rich'
                        };
                        try {
                            Object.defineProperty(msg, 'embeds', {
                                get: () => [fakeEmbed],
                                configurable: true
                            });
                        } catch(e) {}
                    }
                }
            }

            const { generateFromMessages } = require('discord-html-transcripts');
            const htmlAttachment = await generateFromMessages(allMessages, interaction.channel, {
                returnType: 'buffer',
                filename: `transcript-${interaction.channel.name}.html`,
                poweredBy: false,
                saveImages: false,
            });

            // ── Step 4: Convert HTML → PDF with Puppeteer ────────────────────────────
            const tmpDir = os.tmpdir();
            const htmlPath = path.join(tmpDir, `ticket-transcript-${Date.now()}.html`);
            const pdfPath  = path.join(tmpDir, `ticket-transcript-${Date.now()}.pdf`);

            fs.writeFileSync(htmlPath, htmlAttachment);

            let browser;
            try {
                browser = await puppeteer.launch({
                    headless: 'new',
                    executablePath: resolveChromeExecutable(),
                    args: [
                        '--no-sandbox',
                        '--disable-setuid-sandbox',
                        '--disable-dev-shm-usage',
                        '--disable-gpu',
                    ]
                });

                const page = await browser.newPage();
                await page.goto(`file://${htmlPath}`, { waitUntil: 'networkidle0', timeout: 60000 });

                await page.pdf({
                    path: pdfPath,
                    format: 'A4',
                    printBackground: true,
                    margin: { top: '16px', bottom: '16px', left: '16px', right: '16px' }
                });
            } finally {
                if (browser) await browser.close().catch(() => null);
                fs.unlink(htmlPath, () => null);
            }

            // ── Step 5: Build the Discord message and send to transcript channel ──────
            const pdfBuffer = fs.readFileSync(pdfPath);
            fs.unlink(pdfPath, () => null);

            const pdfFilename  = `transcript-${interaction.channel.name}.pdf`;
            const htmlFilename = `transcript-${interaction.channel.name}.html`;

            const pdfFile = new AttachmentBuilder(pdfBuffer, {
                name: pdfFilename,
                description: `PDF transcript for ticket ${interaction.channel.name}`
            });

            const htmlFile = new AttachmentBuilder(Buffer.from(htmlAttachment), {
                name: htmlFilename,
                description: `HTML transcript for ticket ${interaction.channel.name}`
            });

            const ticketNumber = ticketData.ticketNumber
                ? `#${String(ticketData.ticketNumber).padStart(4, '0')}`
                : 'N/A';

            const ownerMention = `<@${ticketData.userId}>`;
            const generatedBy = interaction.user;
            const timestamp = Math.floor(Date.now() / 1000);

            const transcriptContainer = new ContainerBuilder()
                .setAccentColor(0x5865F2)
                .addTextDisplayComponents((td) =>
                    td.setContent(
                        `### 📄 Ticket Transcript\n` +
                        `> **Ticket:** \`${ticketNumber}\`\n` +
                        `> **Channel:** \`${interaction.channel.name}\`\n` +
                        `> **Category:** \`${ticketData.category || 'N/A'}\`\n` +
                        `> **Owner:** ${ownerMention}\n` +
                        `> **Generated By:** ${generatedBy}\n` +
                        `> **Time:** <t:${timestamp}:f>`
                    )
                )
                .addSeparatorComponents((sep) => sep)
                .addTextDisplayComponents((td) =>
                    td.setContent(
                        `👥 **Ticket Participants:**\n` +
                        (participantLines || '> No user participants.')
                    )
                )
                .addSeparatorComponents((sep) => sep)
                .addFileComponents((file) => file.setURL(`attachment://${pdfFilename}`))
                .addFileComponents((file) => file.setURL(`attachment://${htmlFilename}`));

            await transcriptChannel.send({
                components: [transcriptContainer],
                flags: MessageFlags.IsComponentsV2,
                allowedMentions: { parse: [] },
                files: [pdfFile, htmlFile]
            });

            await loadingMessage.delete().catch(() => null);

            const savedContainer = new ContainerBuilder()
                .setAccentColor(0x5865F2)
                .addTextDisplayComponents((td) =>
                    td.setContent('✅ Transcript saved to ' + `<#${transcriptChannel.id}>`)
                );

            await interaction.channel.send({
                components: [savedContainer],
                flags: MessageFlags.IsComponentsV2
            });

            // ── Step 6: Send log ───────────────────────────────────────────────────
            await sendLog(client, interaction.guild, 'TRANSCRIPT', {
                ticketNumber: ticketData.ticketNumber,
                user: interaction.user,
                channel: interaction.channel,
                category: ticketData.category
            }).catch(e => console.error('[Transcript] sendLog error:', e));

        } catch (error) {
            console.error('TranscriptButton error:', error);
        }
    }
