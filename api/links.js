// API privada del acortador. Requiere el encabezado x-brive-key igual a la variable BRIVE_QR_KEY.
// GET    /api/links                 → lista con clics
// GET    /api/links?code=abc        → un link con clics por día (últimos 30)
// POST   /api/links {url,name,code?}→ crea
// PATCH  /api/links {code,url?,name?,off?,locked?} → cambia destino, nombre, lo pausa o lo marca en uso
// DELETE /api/links?code=abc        → borra
const crypto = require('crypto');
const { ready, pipeline, cmd, CODE_RE, randomCode } = require('./_store');

const send = (res, status, data) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
};
const cors = (req, res) => {
  // Permite usar el generador desde otro dominio propio (por ejemplo la vista en Claude).
  const o = req.headers.origin;
  if (o) {
    res.setHeader('Access-Control-Allow-Origin', o);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'content-type,x-brive-key');
    res.setHeader('Access-Control-Max-Age', '600');
  }
};
const keyOk = req => {
  const want = process.env.BRIVE_QR_KEY || '';
  const got = String(req.headers['x-brive-key'] || '');
  if (want.length < 8 || got.length !== want.length) return false;
  return crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want));
};
const cleanUrl = u => {
  try {
    const x = new URL(String(u || '').trim());
    return /^https?:$/.test(x.protocol) ? x.toString() : null;
  } catch (e) {
    return null;
  }
};
const body = async req => {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { return {}; } }
  let s = '';
  for await (const c of req) s += c;
  try { return JSON.parse(s || '{}'); } catch (e) { return {}; }
};

module.exports = async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (!ready()) return send(res, 503, { error: 'no-store', message: 'Falta conectar la base de datos en Vercel.' });
  if (!process.env.BRIVE_QR_KEY) return send(res, 503, { error: 'no-key', message: 'Falta la variable BRIVE_QR_KEY en Vercel.' });
  if (!keyOk(req)) return send(res, 401, { error: 'key', message: 'Clave del equipo incorrecta.' });
  const q = req.query || {};
  try {
    if (req.method === 'GET' && q.code) {
      const code = String(q.code).toLowerCase();
      const [raw, clicks, days, last] = await pipeline([['GET', 'link:' + code], ['GET', 'clicks:' + code], ['HGETALL', 'days:' + code], ['GET', 'last:' + code]]);
      if (!raw) return send(res, 404, { error: 'not-found' });
      const d = {};
      for (let i = 0; i < (days || []).length; i += 2) d[days[i]] = +days[i + 1];
      return send(res, 200, { ...JSON.parse(raw), code, clicks: +clicks || 0, last: last || null, days: d });
    }
    if (req.method === 'GET') {
      const codes = (await cmd('SMEMBERS', 'links')) || [];
      if (!codes.length) return send(res, 200, { links: [] });
      const out = await pipeline(codes.flatMap(c => [['GET', 'link:' + c], ['GET', 'clicks:' + c], ['GET', 'last:' + c]]));
      const links = codes.map((code, i) => {
        const raw = out[i * 3];
        return raw ? { ...JSON.parse(raw), code, clicks: +out[i * 3 + 1] || 0, last: out[i * 3 + 2] || null } : null;
      }).filter(Boolean).sort((a, b) => (b.created || '').localeCompare(a.created || ''));
      return send(res, 200, { links });
    }
    const b = await body(req);
    if (req.method === 'POST') {
      const url = cleanUrl(b.url);
      if (!url) return send(res, 400, { error: 'url', message: 'La URL de destino no es válida.' });
      const now = new Date().toISOString();
      const link = { url, name: String(b.name || '').slice(0, 80), created: now, updated: now };
      let code = b.code ? String(b.code).toLowerCase().trim() : '';
      if (code) {
        if (!CODE_RE.test(code)) return send(res, 400, { error: 'code', message: 'Usa de 3 a 40 letras, números o guiones.' });
        const ok = await cmd('SET', 'link:' + code, JSON.stringify(link), 'NX');
        if (!ok) return send(res, 409, { error: 'taken', message: 'Ese link ya existe, elige otro.' });
      } else {
        for (let i = 0; i < 6 && !code; i++) {
          const c = randomCode(6 + (i > 3 ? 1 : 0));
          if (await cmd('SET', 'link:' + c, JSON.stringify(link), 'NX')) code = c;
        }
        if (!code) return send(res, 500, { error: 'code' });
      }
      await cmd('SADD', 'links', code);
      return send(res, 201, { ...link, code, clicks: 0 });
    }
    if (req.method === 'PATCH') {
      const code = String(b.code || '').toLowerCase();
      const raw = await cmd('GET', 'link:' + code);
      if (!raw) return send(res, 404, { error: 'not-found' });
      const link = JSON.parse(raw);
      // Un link "en uso" no se cambia ni se pausa hasta desbloquearlo.
      if (link.locked && b.locked !== false && (b.url !== undefined || b.off !== undefined)) {
        return send(res, 423, { error: 'locked', message: 'Este link está en uso. Desbloquéalo primero.' });
      }
      if (b.locked !== undefined) link.locked = Boolean(b.locked);
      if (b.url !== undefined) {
        const url = cleanUrl(b.url);
        if (!url) return send(res, 400, { error: 'url', message: 'La URL de destino no es válida.' });
        link.url = url;
      }
      if (b.name !== undefined) link.name = String(b.name).slice(0, 80);
      if (b.off !== undefined) link.off = Boolean(b.off);
      link.updated = new Date().toISOString();
      await cmd('SET', 'link:' + code, JSON.stringify(link));
      return send(res, 200, { ...link, code });
    }
    if (req.method === 'DELETE') {
      const code = String(q.code || b.code || '').toLowerCase();
      const raw = await cmd('GET', 'link:' + code);
      if (raw && JSON.parse(raw).locked) return send(res, 423, { error: 'locked', message: 'Este link está en uso. Desbloquéalo antes de borrarlo.' });
      await pipeline([['DEL', 'link:' + code, 'clicks:' + code, 'days:' + code, 'last:' + code], ['SREM', 'links', code]]);
      return send(res, 200, { ok: true });
    }
    return send(res, 405, { error: 'method' });
  } catch (e) {
    return send(res, 500, { error: 'server', message: 'Error con la base de datos.' });
  }
};
