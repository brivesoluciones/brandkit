// Redirección pública de los links cortos: /r/<código> → destino guardado.
// Cuenta cada visita (total y por día). Usa 302 para que el destino se pueda cambiar después.
const { ready, pipeline, cmd, CODE_RE, today } = require('./_store');

const page = (title, msg) => `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f5f7;font:16px/1.5 Figtree,-apple-system,"Helvetica Neue",Arial,sans-serif;color:#1d1d1f}main{max-width:420px;padding:32px;text-align:center}h1{font-size:28px;letter-spacing:-.03em;margin:0 0 8px}p{color:#6e6e73;margin:0}</style></head><body><main><h1>${title}</h1><p>${msg}</p></main></body></html>`;

module.exports = async (req, res) => {
  const code = String((req.query && req.query.code) || '').toLowerCase();
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (!CODE_RE.test(code) || !ready()) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.end(page('Este enlace no existe', 'Revisa que el código esté completo.'));
  }
  let link = null;
  try {
    const raw = await cmd('GET', 'link:' + code);
    link = raw ? JSON.parse(raw) : null;
  } catch (e) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.end(page('Intenta de nuevo', 'No pudimos abrir este enlace en este momento.'));
  }
  if (!link || link.off) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.end(page(link ? 'Este enlace ya no está activo' : 'Este enlace no existe', link ? 'La campaña terminó o el enlace se desactivó.' : 'Revisa que el código esté completo.'));
  }
  // El conteo no debe frenar la redirección.
  const ua = String(req.headers['user-agent'] || '');
  const bot = /bot|crawl|spider|preview|facebookexternalhit|slurp|whatsapp/i.test(ua);
  if (!bot) {
    pipeline([
      ['INCR', 'clicks:' + code],
      ['HINCRBY', 'days:' + code, today(), 1],
      ['SET', 'last:' + code, new Date().toISOString()]
    ]).catch(() => {});
  }
  res.statusCode = 302;
  res.setHeader('Location', link.url);
  res.end();
};
