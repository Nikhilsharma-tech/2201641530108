import { Request, Response, Router } from 'express';
import { nanoid } from 'nanoid';
import db from './db';
import { logger } from './logger';

const router = Router();

const DEFAULT_VALIDITY_MINUTES = Number(process.env.DEFAULT_VALIDITY_MINUTES || 30);

function computeExpiryMinutes(validityMinutes?: number) {
  const minutes = validityMinutes && Number.isFinite(validityMinutes) ? validityMinutes : DEFAULT_VALIDITY_MINUTES;
  const d = new Date();
  d.setMinutes(d.getMinutes() + minutes);
  // Store as full UTC ISO string with Z to avoid timezone misinterpretation
  return d.toISOString();
}

router.post('/shorturls', (req: Request, res: Response) => {
  const { url, validity, shortcode } = req.body || {};
  const idemKey = (req.get('Idempotency-Key') || '').trim();
  if (idemKey) {
    const cached = db.prepare('SELECT response_json FROM idempotency WHERE key = ?').get(idemKey) as any;
    if (cached) {
      const payload = JSON.parse(cached.response_json);
      return res.status(201).json(payload);
    }
  }
  if (!url) return res.status(400).json({ error: 'url required' });
  try {
    new URL(url);
  } catch {
    return res.status(400).json({ error: 'invalid url' });
  }
  let code = shortcode as string | undefined;
  if (code) {
    if (!/^[-a-zA-Z0-9_]{3,64}$/.test(code)) {
      return res.status(400).json({ error: 'invalid shortcode format' });
    }
    const exists = db.prepare('SELECT id FROM urls WHERE shortcode = ?').get(code);
    if (exists) return res.status(409).json({ error: 'shortcode already in use' });
  } else {
    // ensure uniqueness by retrying a few times
    for (let i = 0; i < 5; i++) {
      const candidate = nanoid(8);
      const exists = db.prepare('SELECT id FROM urls WHERE shortcode = ?').get(candidate);
      if (!exists) {
        code = candidate;
        break;
      }
    }
    if (!code) return res.status(500).json({ error: 'failed to generate unique code' });
  }

  const finalExpiresAt = computeExpiryMinutes(validity);
  const info = db
    .prepare('INSERT INTO urls (user_id, original_url, shortcode, expires_at) VALUES (0, ?, ?, ?)')
    .run(url, code, finalExpiresAt);

  const proto = req.protocol;
  const host = req.get('host');
  const response = {
    shortLink: `${proto}://${host}/${code}`,
    expiry: finalExpiresAt,
  };
  if (idemKey) {
    db.prepare('INSERT OR IGNORE INTO idempotency (key, response_json) VALUES (?, ?)')
      .run(idemKey, JSON.stringify(response));
  }
  return res.status(201).json(response);
});

// List short URLs with basic metadata
router.get('/shorturls', (req: Request, res: Response) => {
  const limit = Math.min(Math.max(parseInt(String(req.query.limit || '100'), 10) || 100, 1), 500);
  const offset = Math.max(parseInt(String(req.query.offset || '0'), 10) || 0, 0);
  const rows = db
    .prepare('SELECT shortcode, original_url as originalUrl, created_at as createdAt, expires_at as expiresAt, clicks as totalClicks FROM urls ORDER BY id DESC LIMIT ? OFFSET ?')
    .all(limit, offset);
  res.json({ items: rows, limit, offset });
});

router.get('/shorturls/:shortcode', (req: Request, res: Response) => {
  const code = req.params.shortcode;
  const row = db
    .prepare('SELECT id, original_url, shortcode, created_at, expires_at, clicks FROM urls WHERE shortcode = ?')
    .get(code) as any;
  if (!row) return res.status(404).json({ error: 'not found' });
  const clicks = db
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

router.get('/:shortcode', (req: Request, res: Response) => {
  const code = req.params.shortcode;
  const row = db
    .prepare('SELECT id, original_url, expires_at, clicks FROM urls WHERE shortcode = ?')
    .get(code) as any;
  if (!row) return res.status(404).json({ error: 'not found' });
  if (row.expires_at && new Date(row.expires_at) < new Date()) {
    return res.status(410).json({ error: 'link expired' });
  }
  db.prepare('UPDATE urls SET clicks = clicks + 1 WHERE id = ?').run(row.id);
  const referrer = req.get('referer') || null;
  const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || '';
  const userAgent = req.get('user-agent') || '';
  const location = ip?.startsWith('192.') ? 'Local Network' : 'Unknown';
  db.prepare('INSERT INTO clicks (url_id, referrer, ip, location, user_agent) VALUES (?, ?, ?, ?, ?)')
    .run(row.id, referrer, ip, location, userAgent);
  res.redirect(row.original_url);
});

export default router;

// Client log ingestion (optional): allows frontend to POST logs instead of console
router.post('/logs', (req: Request, res: Response) => {
  const { level = 'info', msg = '', extra = {} } = req.body || {};
  const safeMsg = typeof msg === 'string' ? msg : String(msg);
  const data = typeof extra === 'object' && extra !== null ? extra : {};
  const selected = (logger as any)[level];
  const method = typeof selected === 'function' ? selected.bind(logger) : logger.info.bind(logger);
  method({ source: 'frontend', ...data }, safeMsg);
  res.status(204).end();
});


