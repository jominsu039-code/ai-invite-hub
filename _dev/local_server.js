'use strict';
/* 로컬 검증용 서버: Vercel 없이 정적 파일과 /api/* 핸들러를 그대로 실행한다. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 4173);
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8', '.png': 'image/png', '.ico': 'image/x-icon'
};

const verifyHandler = require(path.join(ROOT, 'api', 'verify.js'));
const invitesHandler = require(path.join(ROOT, 'api', 'invites.js'));
const actionHandler = require(path.join(ROOT, 'api', 'invites', '[id]', 'action.js'));

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => { data += c; });
    req.on('end', () => resolve(data));
  });
}

const server = http.createServer(async (req, res) => {
  const parsed = url.parse(req.url, true);
  const pathname = decodeURIComponent(parsed.pathname || '/');

  if (pathname.startsWith('/api/')) {
    req.query = parsed.query || {};
    for (const k in req.headers) { req.headers[k.toLowerCase()] = req.headers[k]; }
    const raw = await readBody(req);
    if (raw && /application\/json/i.test(req.headers['content-type'] || '')) {
      try { req.body = JSON.parse(raw); } catch (e) { req.body = raw; }
    }
    try {
      if (pathname === '/api/verify' || pathname === '/api/verify/') return await verifyHandler(req, res);
      if (pathname === '/api/invites' || pathname === '/api/invites/') return await invitesHandler(req, res);
      const m = pathname.match(/^\/api\/invites\/([^/]+)\/action\/?$/);
      if (m) { req.query.id = m[1]; return await actionHandler(req, res); }
    } catch (e) {
      res.statusCode = 500; res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.end(JSON.stringify({ ok: false, error: String(e && e.message || e) }));
    }
    res.statusCode = 404; res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({ ok: false, error: 'not found' }));
  }

  // static
  let p = path.normalize(path.join(ROOT, pathname));
  if (!p.startsWith(ROOT)) { res.statusCode = 403; return res.end('forbidden'); }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  else if (!fs.existsSync(p) && fs.existsSync(p + '/index.html')) p = path.join(p, 'index.html');
  else if (!fs.existsSync(p) && fs.existsSync(p + '.html')) p = p + '.html';
  if (!fs.existsSync(p) || !fs.statSync(p).isFile()) {
    res.statusCode = 404;
    const nf = path.join(ROOT, '404.html');
    if (fs.existsSync(nf)) { res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.end(fs.readFileSync(nf)); }
    return res.end('not found');
  }
  res.statusCode = 200;
  res.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream');
  fs.createReadStream(p).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => console.log('local server on http://127.0.0.1:' + PORT));
