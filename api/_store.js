// Almacenamiento de los links cortos en Upstash Redis (vía su API REST, sin dependencias).
// Vercel agrega estas variables al conectar la base desde Storage / Marketplace.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

const ready = () => Boolean(URL_ && TOKEN);

async function pipeline(cmds) {
  const r = await fetch(URL_.replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds)
  });
  if (!r.ok) throw new Error('store ' + r.status);
  const out = await r.json();
  return out.map(x => {
    if (x.error) throw new Error(x.error);
    return x.result;
  });
}
const cmd = async (...c) => (await pipeline([c]))[0];

const CODE_RE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])?$/;
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
const randomCode = (n = 6) => {
  let s = '';
  const b = require('crypto').randomBytes(n);
  for (let i = 0; i < n; i++) s += ALPHA[b[i] % ALPHA.length];
  return s;
};
const today = () => new Date().toISOString().slice(0, 10);

module.exports = { ready, pipeline, cmd, CODE_RE, randomCode, today };
