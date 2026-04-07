const { PermissionFlagsBits, AttachmentBuilder } = require('discord.js');
const { createTranscript } = require('discord-html-transcripts');
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');
const os = require('os');
const Ticket = require('../../models/Ticket');
const config = require('../../config.json');

module.exports = {
    customId: 'ticket_transcript',
    type: 'button',
    async execute(client, interaction) {
        try {
            // Staff-only
            const ALLOWED_ROLES = config.staffRoles || [];
            const isStaff = interaction.member.roles.cache.some(role => ALLOWED_ROLES.includes(role.id))
                || interaction.member.permissions.has(PermissionFlagsBits.Administrator);

            if (!isStaff) {
                return interaction.reply({ content: '⛔ فقط أعضاء الفريق يمكنهم تحميل الـ Transcript.', ephemeral: true });
            }

            // Check transcript channel is configured
            if (!config.transcriptChannel || config.transcriptChannel === 'CHANNEL_ID') {
                return interaction.reply({ content: '❌ لم يتم تكوين قناة الـ Transcript في `config.json`.', ephemeral: true });
            }

            const transcriptChannel = interaction.guild.channels.cache.get(config.transcriptChannel);
            if (!transcriptChannel) {
                return interaction.reply({ content: '❌ قناة الـ Transcript غير موجودة أو البوت لا يملك صلاحية الوصول إليها.', ephemeral: true });
            }

            const ticketData = await Ticket.findOne({ channelId: interaction.channel.id });
            if (!ticketData) {
                return interaction.reply({ content: '❌ لم يتم العثور على بيانات هذه التذكرة في قاعدة البيانات.', ephemeral: true });
            }

            await interaction.deferReply({ ephemeral: true });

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
                .map(({ user, count }) => `> <@${user.id}> — **${count}** رسالة`)
                .join('\n');

            // ── Step 3: Generate HTML transcript ─────────────────────────────────────
            const htmlAttachment = await createTranscript(interaction.channel, {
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
                fs.unlink(htmlPath, () => null); // clean up html temp file
            }

            // ── Step 5: Build the Discord message and send to transcript channel ──────
            const pdfBuffer = fs.readFileSync(pdfPath);
            fs.unlink(pdfPath, () => null); // clean up pdf temp file

            const pdfFile = new AttachmentBuilder(pdfBuffer, {
                name: `transcript-${interaction.channel.name}.pdf`,
                description: `PDF transcript for ticket ${interaction.channel.name}`
            });

            const ticketNumber = ticketData.ticketNumber
                ? `#${String(ticketData.ticketNumber).padStart(4, '0')}`
                : 'N/A';

            const ownerMention = `<@${ticketData.userId}>`;
            const closedBy = interaction.user;

            const summaryContent =
                `📄 **Ticket Transcript**\n` +
                `> **Ticket:** ${ticketNumber}\n` +
                `> **Channel:** \`${interaction.channel.name}\`\n` +
                `> **Category:** \`${ticketData.category || 'N/A'}\`\n` +
                `> **Owner:** ${ownerMention}\n` +
                `> **Generated By:** ${closedBy}\n` +
                `> **Time:** <t:${Math.floor(Date.now() / 1000)}:f>\n\n` +
                `👥 **المشاركون في التذكرة:**\n` +
                (participantLines || '> لا يوجد مشاركون من المستخدمين.');

            await transcriptChannel.send({
                content: summaryContent,
                files: [pdfFile]
            });

            await interaction.editReply({
                content: `✅ تم إنشاء وإرسال الـ Transcript بنجاح إلى ${transcriptChannel}!`
            });

        } catch (error) {
            console.error('TranscriptButton error:', error);
            const method = interaction.deferred ? 'editReply' : 'reply';
            await interaction[method]({
                content: `❌ حدث خطأ أثناء إنشاء الـ Transcript:\n\`\`\`${error.message}\`\`\``,
                ephemeral: true
            }).catch(() => null);
        }
    }
};
