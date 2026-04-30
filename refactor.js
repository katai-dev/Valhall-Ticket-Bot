/**
 * Codemod — Phase 2: Full cleanup + proper injection
 *
 * Goals:
 *  1. Remove all leftover `const config = require('.../ticketConfig')` lines
 *  2. Remove top-level `const ALLOWED_ROLES = config.staffRoles || []`
 *     (these are moved inside the run function where config is fetched async)
 *  3. Inject the DB fetch + move ALLOWED_ROLES inside each run/async function
 */

const fs = require('fs');
const path = require('path');

const BASE = path.join(__dirname, 'src');

// Files we never touch
const SKIP_PATTERNS = [
    'database\\models', 'config.js', 'ticketConfig.js',
    'refactor.js', 'Logger.js', 'Validator.js', 'EmbedHelper.js', 'helpers.js'
];

const injection = `
        // ── Ticket Settings from DB ───────────────────────────────────────
        const GuildSettings = client.db.model('GuildSettings');
        const _guildId = interaction?.guildId ?? message?.guild?.id ?? guild?.id ?? null;
        const _guildSettings = _guildId ? await GuildSettings.getOrCreate(_guildId) : null;
        const config = _guildSettings?.ticketSettings ?? {};
        const ALLOWED_ROLES = config.staffRoles ?? [];
        // ─────────────────────────────────────────────────────────────────
`;

function getAllJs(dir) {
    const out = [];
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) out.push(...getAllJs(full));
        else if (e.name.endsWith('.js')) out.push(full);
    }
    return out;
}

let total = 0;
let skipped = 0;

for (const file of getAllJs(BASE)) {
    // Skip irrelevant files
    if (SKIP_PATTERNS.some(p => file.includes(p))) { skipped++; continue; }

    let src = fs.readFileSync(file, 'utf8');

    // Only process files that still reference ticketConfig or the old top-level config
    const usesConfig = src.includes('ticketConfig') || src.includes("require('../../../config')") || src.includes("require('../../config')");
    if (!usesConfig) { skipped++; continue; }

    console.log('Processing:', path.relative(BASE, file));

    // ── Step 1: Remove the old `const config = require(...)` line ──────────
    src = src.replace(/^const config = require\(['"][^'"]*(?:ticketConfig|config)['"]\)(?:\.ticket)?;\r?\n/gm, '');

    // ── Step 2: Remove top-level `const ALLOWED_ROLES = config.staffRoles || []` ──
    // Only top-level (not indented) to avoid removing ones already inside functions
    src = src.replace(/^const ALLOWED_ROLES = config\.staffRoles \|\| \[\];\r?\n/gm, '');

    // ── Step 3: Inject config fetch at the start of the run/execute function ─
    // Pattern A:  run: async (client, interaction) => {
    // Pattern B:  module.exports.run = async (client, message, args) => {
    // Pattern C:  run: async (client) => {  (jobs)
    // Pattern D:  export async function run(...)  — not used here
    // Pattern E:  async function NAME(client, ...) {  (utils)
    // Pattern F:  module.exports = async (client, ...) => {

    // We only inject ONCE per file
    if (src.includes('GuildSettings.getOrCreate')) {
        // Already had injection from the previous codemod run — replace old broken injection
        src = src.replace(
            /\/\/ ── Ticket Settings from DB[\s\S]*?\/\/ ─{5,}\n/,
            injection
        );
    } else {
        // Fresh injection
        const patterns = [
            // run: async (...) => {
            /(run:\s*async\s*\([^)]*\)\s*=>\s*\{)/,
            // module.exports.run = async (...) => {
            /(module\.exports\.run\s*=\s*async\s*\([^)]*\)\s*=>\s*\{)/,
            // async function NAME(...) {
            /(async\s+function\s+\w+\s*\([^)]*\)\s*\{)/,
            // module.exports = async (...) => {
            /(module\.exports\s*=\s*async\s*\([^)]*\)\s*=>\s*\{)/,
        ];

        let injected = false;
        for (const pat of patterns) {
            if (pat.test(src)) {
                src = src.replace(pat, `$1${injection}`);
                injected = true;
                break;
            }
        }

        if (!injected) {
            console.warn('  ⚠️  Could not find injection point — skipping');
            continue;
        }
    }

    fs.writeFileSync(file, src, 'utf8');
    total++;
}

console.log(`\n✅ Done — ${total} files refactored, ${skipped} skipped.`);
