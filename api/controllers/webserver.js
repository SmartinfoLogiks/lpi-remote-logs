/**
 * Log Explorer — Express Backend
 * ─────────────────────────────
 * Routes:
 *   GET /api/logs          - fetch logs with filters
 *   GET /api/logs/sources  - list unique sources
 *   GET /api/logs/stats    - summary statistics
 *   POST /api/logs         - ingest a new log entry
 *   DELETE /api/logs/:id   - delete a log entry
 *
 * Storage: in-memory (swap `store` with your DB adapter)
 */

const express   = require('express');
const path      = require('path');
const { v4: uuid } = require('uuid');

const app  = express();
const PORT = CONFIG.dashboard_port || 3000;

if(CONFIG.enable_dashboard) {
  app.use(express.json());
  app.use(express.static(path.join(process.env.ROOT_PATH, 'public')));

  /* ─────────────────────────────────────────────────
     IN-MEMORY STORE  (replace with DB adapter)
  ───────────────────────────────────────────────── */
  let store = [];

  // Seed demo data on startup
  function seedDemoData () {
    const LEVELS  = ['error', 'warn', 'info', 'info', 'info', 'debug', 'verbose'];
    const SOURCES = ['api-gateway', 'auth-service', 'worker', 'db-pool', 'mailer', 'cron'];
    const MSGS    = [
      'Connection timeout after 5000ms',
      'Rate limit exceeded for IP 192.168.1.105',
      'Request processed successfully in {ms}ms',
      'User authenticated: uid={uid}',
      'Database query executed in {ms}ms',
      'Scheduled job "cleanup" started',
      'Cache miss – fetching from origin',
      'JWT token issued, exp=3600',
      'Retrying failed request (attempt {n}/3)',
      'Graceful shutdown initiated',
      'Worker spawned on port {port}',
      'Health check OK',
      'Email sent to user@example.com',
      'Redis PING latency: {ms}ms',
      'Unhandled exception in route handler',
    ];

    const now = Date.now();
    store = Array.from({ length: 300 }, (_, i) => {
      const msg = MSGS[i % MSGS.length]
        .replace('{ms}',   Math.floor(Math.random() * 500))
        .replace('{uid}',  Math.floor(Math.random() * 99999))
        .replace('{n}',    Math.floor(Math.random() * 3) + 1)
        .replace('{port}', 3000 + Math.floor(Math.random() * 10));

      return {
        id:        uuid(),
        timestamp: new Date(now - i * 18000 - Math.random() * 12000).toISOString(),
        level:     LEVELS[Math.floor(Math.random() * LEVELS.length)],
        source:    SOURCES[Math.floor(Math.random() * SOURCES.length)],
        message:   msg,
        meta: {
          pid:  Math.floor(Math.random() * 9999),
          node: `node-${Math.floor(Math.random() * 4) + 1}`,
          v:    1,
        },
      };
    });
  }

  seedDemoData();

  /* ─────────────────────────────────────────────────
     HELPERS
  ───────────────────────────────────────────────── */
  function parseDateParam (val) {
    if (!val) return null;
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  }

  /* ─────────────────────────────────────────────────
     GET /api/logs
     Query params:
       level   - error|warn|info|debug|verbose
       source  - string
       from    - ISO date string
       to      - ISO date string
       search  - text search in message
       sort    - asc|desc (default: desc)
       limit   - number (default: 500, max: 2000)
       offset  - number (default: 0)
  ───────────────────────────────────────────────── */
  app.get('/api/logs', (req, res) => {
    try {
      let results = [...store];

      // ── Filter: level ──
      if (req.query.level && req.query.level !== 'all') {
        const lvl = req.query.level.toLowerCase();
        results = results.filter(l => l.level === lvl);
      }

      // ── Filter: source ──
      if (req.query.source && req.query.source !== 'all') {
        results = results.filter(l => l.source === req.query.source);
      }

      // ── Filter: date range ──
      const from = parseDateParam(req.query.from);
      const to   = parseDateParam(req.query.to);
      if (from) results = results.filter(l => new Date(l.timestamp) >= from);
      if (to)   results = results.filter(l => new Date(l.timestamp) <= to);

      // ── Filter: full-text search ──
      if (req.query.search) {
        const q = req.query.search.toLowerCase();
        results = results.filter(l =>
          (l.message || '').toLowerCase().includes(q) ||
          (l.source  || '').toLowerCase().includes(q)
        );
      }

      // ── Sort ──
      const sortDir = req.query.sort === 'asc' ? 1 : -1;
      results.sort((a, b) =>
        sortDir * (new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
      );

      // ── Paginate ──
      const limit  = Math.min(parseInt(req.query.limit)  || 500, 2000);
      const offset = parseInt(req.query.offset) || 0;
      const total  = results.length;
      const page   = results.slice(offset, offset + limit);

      res.json({
        logs:   page,
        total,
        offset,
        limit,
        hasMore: offset + limit < total,
      });

    } catch (err) {
      console.error('[GET /api/logs]', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  /* ─────────────────────────────────────────────────
     GET /api/logs/sources
  ───────────────────────────────────────────────── */
  app.get('/api/logs/sources', (_req, res) => {
    const srcMap = {};
    store.forEach(l => { srcMap[l.source] = (srcMap[l.source] || 0) + 1; });
    const sources = Object.entries(srcMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
    res.json(sources);
  });

  /* ─────────────────────────────────────────────────
     GET /api/logs/stats
  ───────────────────────────────────────────────── */
  app.get('/api/logs/stats', (_req, res) => {
    const counts = { error: 0, warn: 0, info: 0, debug: 0, verbose: 0 };
    let oldest = null, newest = null;

    store.forEach(l => {
      if (counts[l.level] !== undefined) counts[l.level]++;
      const t = new Date(l.timestamp).getTime();
      if (!oldest || t < oldest) oldest = t;
      if (!newest || t > newest) newest = t;
    });

    res.json({
      total:  store.length,
      counts,
      oldest: oldest ? new Date(oldest).toISOString() : null,
      newest: newest ? new Date(newest).toISOString() : null,
    });
  });

  /* ─────────────────────────────────────────────────
     POST /api/logs
     Body: { level, source, message, meta? }
  ───────────────────────────────────────────────── */
  app.post('/api/logs', (req, res) => {
    const { level, source, message, meta } = req.body;

    if (!level || !source || !message) {
      return res.status(400).json({ error: 'level, source, and message are required' });
    }

    const VALID_LEVELS = ['error', 'warn', 'info', 'debug', 'verbose'];
    if (!VALID_LEVELS.includes(level.toLowerCase())) {
      return res.status(400).json({ error: `Invalid level. Must be one of: ${VALID_LEVELS.join(', ')}` });
    }

    const entry = {
      id:        uuid(),
      timestamp: new Date().toISOString(),
      level:     level.toLowerCase(),
      source:    String(source),
      message:   String(message),
      meta:      meta && typeof meta === 'object' ? meta : {},
    };

    store.unshift(entry); // newest first in store

    // Keep store bounded (optional: remove oldest after 10k)
    if (store.length > 10000) store.splice(10000);

    res.status(201).json(entry);
  });

  /* ─────────────────────────────────────────────────
     DELETE /api/logs/:id
  ───────────────────────────────────────────────── */
  app.delete('/api/logs/:id', (req, res) => {
    const idx = store.findIndex(l => l.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    store.splice(idx, 1);
    res.json({ deleted: true });
  });

  /* ─────────────────────────────────────────────────
     DELETE /api/logs  (clear all — use with care)
  ───────────────────────────────────────────────── */
  app.delete('/api/logs', (_req, res) => {
    const count = store.length;
    store = [];
    res.json({ deleted: count });
  });

  /* ─────────────────────────────────────────────────
     DEMO: POST /api/logs/seed  (re-seed demo data)
  ───────────────────────────────────────────────── */
  app.post('/api/logs/seed', (_req, res) => {
    seedDemoData();
    res.json({ seeded: store.length });
  });

  /* ─────────────────────────────────────────────────
     CATCH-ALL → SPA
  ───────────────────────────────────────────────── */
  app.get('*', (_req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  /* ─────────────────────────────────────────────────
     START
  ───────────────────────────────────────────────── */
  app.listen(PORT, () => {
    console.log(`\n🟢 Log Explorer running → http://localhost:${PORT}`);
    console.log(`   Store seeded with ${store.length} demo entries\n`);
  });

}