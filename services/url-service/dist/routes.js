"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const nanoid_1 = require("nanoid");
const db_1 = __importDefault(require("./db"));
const router = (0, express_1.Router)();
const DEFAULT_VALIDITY_MINUTES = Number(process.env.DEFAULT_VALIDITY_MINUTES || 30);
function computeExpiryMinutes(validityMinutes) {
    const minutes = validityMinutes && Number.isFinite(validityMinutes) ? validityMinutes : DEFAULT_VALIDITY_MINUTES;
    const d = new Date();
    d.setMinutes(d.getMinutes() + minutes);
    return d.toISOString().slice(0, 19).replace('T', ' ');
}
router.post('/shorturls', (req, res) => {
    const { url, validity, shortcode } = req.body || {};
    if (!url)
        return res.status(400).json({ error: 'url required' });
    try {
        new URL(url);
    }
    catch {
        return res.status(400).json({ error: 'invalid url' });
    }
    let code = shortcode;
    if (code) {
        if (!/^[-a-zA-Z0-9_]{3,64}$/.test(code)) {
            return res.status(400).json({ error: 'invalid shortcode format' });
        }
        const exists = db_1.default.prepare('SELECT id FROM urls WHERE shortcode = ?').get(code);
        if (exists)
            return res.status(409).json({ error: 'shortcode already in use' });
    }
    else {
        // ensure uniqueness by retrying a few times
        for (let i = 0; i < 5; i++) {
            const candidate = (0, nanoid_1.nanoid)(8);
            const exists = db_1.default.prepare('SELECT id FROM urls WHERE shortcode = ?').get(candidate);
            if (!exists) {
                code = candidate;
                break;
            }
        }
        if (!code)
            return res.status(500).json({ error: 'failed to generate unique code' });
    }
    const finalExpiresAt = computeExpiryMinutes(validity);
    const info = db_1.default
        .prepare('INSERT INTO urls (user_id, original_url, shortcode, expires_at) VALUES (0, ?, ?, ?)')
        .run(url, code, finalExpiresAt);
    const proto = req.protocol;
    const host = req.get('host');
    return res.status(201).json({
        shortLink: `${proto}://${host}/${code}`,
        expiry: new Date(finalExpiresAt + 'Z').toISOString(),
    });
});
router.get('/shorturls/:shortcode', (req, res) => {
    const code = req.params.shortcode;
    const row = db_1.default
        .prepare('SELECT id, original_url, shortcode, created_at, expires_at, clicks FROM urls WHERE shortcode = ?')
        .get(code);
    if (!row)
        return res.status(404).json({ error: 'not found' });
    const clicks = db_1.default
        .prepare('SELECT clicked_at as timestamp, referrer as source, location, ip, user_agent as userAgent FROM clicks WHERE url_id = ? ORDER BY id DESC')
        .all(row.id);
    res.json({
        shortcode: row.shortcode,
        originalUrl: row.original_url,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        totalClicks: row.clicks,
        clicks,
    });
});
router.get('/:shortcode', (req, res) => {
    const code = req.params.shortcode;
    const row = db_1.default
        .prepare('SELECT id, original_url, expires_at, clicks FROM urls WHERE shortcode = ?')
        .get(code);
    if (!row)
        return res.status(404).json({ error: 'not found' });
    if (row.expires_at && new Date(row.expires_at) < new Date()) {
        return res.status(410).json({ error: 'link expired' });
    }
    db_1.default.prepare('UPDATE urls SET clicks = clicks + 1 WHERE id = ?').run(row.id);
    const referrer = req.get('referer') || null;
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || '';
    const userAgent = req.get('user-agent') || '';
    const location = ip?.startsWith('192.') ? 'Local Network' : 'Unknown';
    db_1.default.prepare('INSERT INTO clicks (url_id, referrer, ip, location, user_agent) VALUES (?, ?, ?, ?, ?)')
        .run(row.id, referrer, ip, location, userAgent);
    res.redirect(row.original_url);
});
exports.default = router;
