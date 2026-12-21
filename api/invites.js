'use strict';

const { verifyUrl, normalizeUrl, AGENTS } = require('./_lib/verify');
const { sb, DbError, INVITE_COLUMNS, publicInvite } = require('./_lib/db');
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
function cleanText(s, max) {
  return String(s == null ? '' : s)
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}
const SCOPE_LABEL = { public: '누구나 사용 가능', once: '1회용', friends: '지인에게만' };
const AGENT_BY_ID = new Map(AGENTS.map(a => [a.id, a]));

async function listInvites(req, res) {
  let limit = parseInt((req.query && req.query.limit) || '60', 10);
  if (!Number.isFinite(limit) || limit < 1) limit = 60;
  if (limit > 100) limit = 100;
  const { data } = await sb(
    'ai_invites?status=eq.active&order=created_at.desc&limit=' + limit + '&select=' + encodeURIComponent(INVITE_COLUMNS)
  );
  const invites = (Array.isArray(data) ? data : []).map(publicInvite);
  return json(res, 200, { ok: true, count: invites.length, invites });
}

async function createInvite(req, res) {
  const body = parseBody(req);
  const rawUrl = typeof body.url === 'string' ? body.url : '';
  if (!rawUrl.trim()) return json(res, 400, { ok: false, error: '초대장 링크를 입력해 주세요.' });

  const ip = clientIp(req);
  const rl = rateLimit('invites:post:' + ip, 12, 10 * 60 * 1000);
  if (!rl.ok) {
    res.setHeader('Retry-After', String(rl.retryAfter));
    return json(res, 429, { ok: false, error: '등록 요청이 너무 잦습니다. ' + rl.retryAfter + '초 뒤에 다시 시도해 주세요.' });
  }

  // ★ 서버 내부에서 검증을 다시 실행한다 — 클라이언트가 보내는 official/status 값은 신뢰하지 않는다.
  const verify = await verifyUrl(rawUrl);
  if (!verify.ok) {
    return json(res, 422, { ok: false, error: verify.message || '검증을 통과하지 못한 링크입니다.', result: verify });
  }

  let storedUrl, urlNormalized;
  try {
    storedUrl = normalizeUrl(verify.url);
    urlNormalized = normalizeUrl(verify.finalUrl || verify.url);
  } catch (e) {
    return json(res, 400, { ok: false, error: '주소를 정규화하지 못했습니다.' });
  }
  if (urlNormalized.length > 600) return json(res, 400, { ok: false, error: '주소가 너무 깁니다.' });

  // 에이전트 이름: 검증 결과로 확인된 공식 에이전트를 우선, 없으면 사용자가 고른 카탈로그 항목
  let agent = verify.agentId ? AGENT_BY_ID.get(verify.agentId) : null;
  if (!agent && typeof body.agentId === 'string' && AGENT_BY_ID.has(body.agentId)) agent = AGENT_BY_ID.get(body.agentId);

  const scopeKey = Object.prototype.hasOwnProperty.call(SCOPE_LABEL, body.shareScope) ? body.shareScope : 'public';
  let remaining = null;
  if (body.remaining !== undefined && body.remaining !== null && body.remaining !== '') {
    const n = Number(body.remaining);
    if (!Number.isInteger(n) || n < 0 || n > 99) {
      return json(res, 400, { ok: false, error: '남은 초대 수는 0~99 사이 정수로 적어 주세요.' });
    }
    if (n === 0) return json(res, 400, { ok: false, error: '남은 초대 수가 0장이면 등록할 수 없습니다.' });
    remaining = n;
  } else if (verify.official && /\/i\/|\/invite|invite=/i.test(verify.finalUrl || '')) {
    remaining = null; // 초대 링크에 남은 수가 적혀 있지 않으면 미표기
  } else if (scopeKey === 'once') {
    remaining = 1;
  }

  const row = {
    agent_slug: agent ? agent.id : '',
    agent_name: agent ? agent.name : (verify.finalDomain || stripDomain(verify.finalUrl)),
    url: storedUrl,
    url_normalized: urlNormalized,
    final_url: verify.finalUrl || storedUrl,
    final_domain: verify.finalDomain || '',
    page_title: cleanText(verify.title, 140),
    official: !!verify.official,
    note: cleanText(body.note, 120),
    share_scope: SCOPE_LABEL[scopeKey],
    status: 'active',
    remaining: remaining,
    used_count: 0,
    report_count: 0,
    verify_code: verify.status || null
  };

  // 중복 링크 확인 (정규화 기준)
  const dup = await sb('ai_invites?url_normalized=eq.' + encodeURIComponent(urlNormalized) + '&select=id&limit=1');
  if (Array.isArray(dup.data) && dup.data.length) {
    return json(res, 409, { ok: false, error: '이미 게시판에 등록된 링크입니다.', existingId: dup.data[0].id, result: verify });
  }

  try {
    const ins = await sb('ai_invites', { method: 'POST', body: row, prefer: 'return=representation' });
    const inserted = Array.isArray(ins.data) ? ins.data[0] : ins.data;
    return json(res, 201, { ok: true, invite: publicInvite(inserted), result: verify });
  } catch (e) {
    if (e instanceof DbError && (e.code === '23505' || e.status === 409)) {
      return json(res, 409, { ok: false, error: '이미 게시판에 등록된 링크입니다.', result: verify });
    }
    throw e;
  }
}

function stripDomain(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return; }
  try {
    if (req.method === 'GET') return await listInvites(req, res);
    if (req.method === 'POST') return await createInvite(req, res);
    res.setHeader('Allow', 'GET, POST');
    return json(res, 405, { ok: false, error: '지원하지 않는 메서드입니다.' });
  } catch (e) {
    if (e instanceof DbError) {
      const code = e.code === 'db_not_configured' ? 503 : (e.code === 'db_unreachable' ? 502 : 500);
      return json(res, code, { ok: false, error: e.message, code: e.code });
    }
    return json(res, 500, { ok: false, error: '서버 오류가 났습니다. 잠시 후 다시 시도해 주세요.' });
  }
};
