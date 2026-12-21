'use strict';

const { verifyUrl } = require('./_lib/verify');
const { clientIp, rateLimit } = require('./_lib/rate');

function json(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body) {
    try { return JSON.parse(req.body); } catch (e) { return {}; }
  }
  return {};
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return; }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { ok: false, reason: 'method_not_allowed', message: 'POST로만 호출할 수 있습니다.' });
  }
  const ip = clientIp(req);
  const rl = rateLimit('verify:' + ip, 40, 5 * 60 * 1000);
  if (!rl.ok) {
    res.setHeader('Retry-After', String(rl.retryAfter));
    return json(res, 429, { ok: false, reason: 'rate_limited', message: '검증 요청이 너무 잦습니다. ' + rl.retryAfter + '초 뒤에 다시 시도해 주세요.', retryAfter: rl.retryAfter });
  }
  const body = parseBody(req);
  const url = typeof body.url === 'string' ? body.url : '';
  if (!url.trim()) {
    return json(res, 400, { ok: false, reason: 'invalid_url', message: '검증할 링크 주소를 입력해 주세요.' });
  }
  if (url.length > 2048) {
    return json(res, 400, { ok: false, reason: 'invalid_url', message: '2,048자를 넘는 주소는 확인할 수 없습니다.' });
  }
  try {
    const result = await verifyUrl(url);
    return json(res, 200, result);
  } catch (e) {
    return json(res, 500, { ok: false, reason: 'server_error', message: '검증 중 서버 오류가 났습니다. 잠시 후 다시 시도해 주세요.' });
  }
};
