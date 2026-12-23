const ALLOWED_EVENTS = new Set([
  'app_opened',
  'conversion_started',
  'conversion_succeeded',
  'conversion_failed',
]);

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...extraHeaders },
  });
}

function isObject(v) { return v && typeof v === 'object' && !Array.isArray(v); }

function cleanStr(v, max = 64) {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!s) return null;
  return s.slice(0, max);
}

async function readJson(request) {
  const ct = request.headers.get('content-type') || '';
  if (!ct.includes('application/json')) return null;
  try { return await request.json(); } catch { return null; }
}

function requireAdmin(request, env) {
  const token = env.ADMIN_TOKEN;
  if (!token) return false;
  const auth = request.headers.get('authorization') || '';
  return auth === `Bearer ${token}`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/health') {
      return json({ ok: true });
    }

    if (request.method === 'POST' && url.pathname === '/event') {
      const body = await readJson(request);
      if (!isObject(body)) return json({ ok: false, error: 'invalid_json' }, 400);

      const event = cleanStr(body.event, 64);
      const install_id = cleanStr(body.install_id, 80);
      if (!event || !ALLOWED_EVENTS.has(event)) return json({ ok: false, error: 'invalid_event' }, 400);
      if (!install_id) return json({ ok: false, error: 'invalid_install_id' }, 400);

      const app_version = cleanStr(body.app_version, 32);
      const os = cleanStr(body.os, 32);
      const arch = cleanStr(body.arch, 32);
      const error_type = cleanStr(body.error_type, 64);
      const ts = cleanStr(body.ts, 64) || new Date().toISOString();

      await env.DB.prepare(
        `INSERT INTO events (install_id, event, app_version, os, arch, error_type, ts)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).bind(install_id, event, app_version, os, arch, error_type, ts).run();

      return json({ ok: true });
    }

    if (request.method === 'GET' && url.pathname === '/stats') {
      if (!requireAdmin(request, env)) return json({ ok: false, error: 'unauthorized' }, 401);

      const days = Math.min(Math.max(parseInt(url.searchParams.get('days') || '30', 10) || 30, 1), 365);
      const since = `-${days} days`;

      const totals = await env.DB.prepare(`
        SELECT
          COUNT(*) AS total_events,
          COUNT(DISTINCT install_id) AS unique_installs,
          SUM(CASE WHEN event='app_opened' THEN 1 ELSE 0 END) AS app_opens,
          SUM(CASE WHEN event='conversion_started' THEN 1 ELSE 0 END) AS conversions_started,
          SUM(CASE WHEN event='conversion_succeeded' THEN 1 ELSE 0 END) AS conversions_succeeded,
          SUM(CASE WHEN event='conversion_failed' THEN 1 ELSE 0 END) AS conversions_failed
        FROM events
        WHERE created_at >= datetime('now', ?)
      `).bind(since).first();

      const daily = await env.DB.prepare(`
        SELECT
          date(created_at) AS day,
          COUNT(DISTINCT install_id) AS active_installs,
          SUM(CASE WHEN event='app_opened' THEN 1 ELSE 0 END) AS opens,
          SUM(CASE WHEN event='conversion_succeeded' THEN 1 ELSE 0 END) AS succeeded,
          SUM(CASE WHEN event='conversion_failed' THEN 1 ELSE 0 END) AS failed
        FROM events
        WHERE created_at >= datetime('now', ?)
        GROUP BY date(created_at)
        ORDER BY day DESC
        LIMIT 90
      `).bind(since).all();

      const byOs = await env.DB.prepare(`
        SELECT COALESCE(os,'unknown') AS os, COUNT(DISTINCT install_id) AS installs
        FROM events
        WHERE created_at >= datetime('now', ?)
        GROUP BY COALESCE(os,'unknown')
        ORDER BY installs DESC
      `).bind(since).all();

      const versions = await env.DB.prepare(`
        SELECT COALESCE(app_version,'unknown') AS app_version, COUNT(DISTINCT install_id) AS installs
        FROM events
        WHERE created_at >= datetime('now', ?)
        GROUP BY COALESCE(app_version,'unknown')
        ORDER BY installs DESC
        LIMIT 20
      `).bind(since).all();

      return json({
        ok: true,
        range_days: days,
        totals: totals || {},
        daily: daily.results || [],
        by_os: byOs.results || [],
        versions: versions.results || [],
      });
    }

    return json({ ok: false, error: 'not_found' }, 404);
  },
};
