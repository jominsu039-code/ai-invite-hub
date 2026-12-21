'use strict';

/** 메모리 기반 IP Rate Limit (서버리스 인스턴스 단위) */

const store = globalThis.__aihRateStore || (globalThis.__aihRateStore = new Map());

function clientIp(req) {
  const xff = (req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip'])) || '';
  const first = String(xff).split(',')[0].trim();
  if (first) return first;
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}

function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  let b = store.get(key);
  if (!b || b.reset <= now) {
    b = { count: 0, reset: now + windowMs };
    store.set(key, b);
  }
  b.count += 1;
  if (store.size > 5000) {
    for (const [k, v] of store) { if (v.reset <= now) store.delete(k); }
  }
  if (b.count > limit) {
    return { ok: false, retryAfter: Math.max(1, Math.ceil((b.reset - now) / 1000)) };
  }
  return { ok: true, retryAfter: 0 };
}

function ipHashIp(ip) {
  // 로그·키에 IP 원문을 오래 남기지 않기 위한 짧은 해시
  let h = 2166136261;
  const s = String(ip || '');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

module.exports = { clientIp, rateLimit, ipHashIp };
