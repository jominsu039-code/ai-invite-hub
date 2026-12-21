'use strict';

const { sb, DbError, INVITE_COLUMNS, publicInvite } = require('../../_lib/db');
const { clientIp, rateLimit } = require('../../_lib/rate');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REPORT_HIDE_THRESHOLD = 3;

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
function getId(req) {
  if (req.query && req.query.id) return String(req.query.id);
  const m = String(req.url || '').split('?')[0].match(/\/api\/invites\/([^/]+)\/action\/?$/);
  return m ? decodeURIComponent(m[1]) : '';
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return; }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { ok: false, error: 'POST로만 호출할 수 있습니다.' });
  }
  const id = getId(req);
  if (!UUID_RE.test(id)) return json(res, 400, { ok: false, error: '초대장 ID가 올바르지 않습니다.' });
  const body = parseBody(req);
  const action = body.action;
  if (action !== 'used' && action !== 'report') {
    return json(res, 400, { ok: false, error: 'action은 used 또는 report만 가능합니다.' });
  }

  const ip = clientIp(req);
  const rl = rateLimit('invites:action:' + ip, 40, 10 * 60 * 1000);
  if (!rl.ok) {
    res.setHeader('Retry-After', String(rl.retryAfter));
    return json(res, 429, { ok: false, error: '요청이 너무 잦습니다. ' + rl.retryAfter + '초 뒤에 다시 시도해 주세요.' });
  }

  try {
    const cur = await sb('ai_invites?id=eq.' + encodeURIComponent(id) + '&select=' + encodeURIComponent(INVITE_COLUMNS) + '&limit=1');
    const row = Array.isArray(cur.data) ? cur.data[0] : null;
    if (!row) return json(res, 404, { ok: false, error: '초대장을 찾을 수 없습니다. 이미 내려갔을 수 있습니다.' });
    if (row.status !== 'active') {
      return json(res, 409, { ok: false, error: '이미 게시판에서 내려간 초대장입니다.' });
    }

    const now = new Date().toISOString();

    if (action === 'used') {
      const usedCount = (row.used_count || 0) + 1;
      const remaining = row.remaining === null || row.remaining === undefined ? null : Math.max(0, row.remaining - 1);
      const exhausted = remaining !== null && remaining <= 0;
      const patch = {
        used_count: usedCount,
        remaining: remaining,
        status: exhausted ? 'exhausted' : 'active',
        updated_at: now
      };
      const upd = await sb('ai_invites?id=eq.' + encodeURIComponent(id), { method: 'PATCH', body: patch, prefer: 'return=representation' });
      const updated = Array.isArray(upd.data) ? upd.data[0] : upd.data;
      return json(res, 200, { ok: true, action: 'used', exhausted: exhausted, invite: publicInvite(updated || Object.assign({}, row, patch)) });
    }

    // report
    const reportCount = (row.report_count || 0) + 1;
    const hidden = reportCount >= REPORT_HIDE_THRESHOLD;
    const patch = {
      report_count: reportCount,
      status: hidden ? 'hidden' : 'active',
      updated_at: now
    };
    const upd = await sb('ai_invites?id=eq.' + encodeURIComponent(id), { method: 'PATCH', body: patch, prefer: 'return=representation' });
    const updated = Array.isArray(upd.data) ? upd.data[0] : upd.data;
    return json(res, 200, {
      ok: true,
      action: 'report',
      reportCount: reportCount,
      hidden: hidden,
      threshold: REPORT_HIDE_THRESHOLD,
      invite: hidden ? null : publicInvite(updated || Object.assign({}, row, patch)),
      message: hidden
        ? '신고가 ' + REPORT_HIDE_THRESHOLD + '회 누적되어 자동으로 숨김 처리했습니다.'
        : '신고를 접수했습니다. (' + reportCount + '/' + REPORT_HIDE_THRESHOLD + ')'
    });
  } catch (e) {
    if (e instanceof DbError) {
      const code = e.code === 'db_not_configured' ? 503 : (e.code === 'db_unreachable' ? 502 : 500);
      return json(res, code, { ok: false, error: e.message, code: e.code });
    }
    return json(res, 500, { ok: false, error: '요청을 처리하지 못했습니다.' });
  }
};
