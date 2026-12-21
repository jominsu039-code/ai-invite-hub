'use strict';

/**
 * AI 에이전트 초대장 링크 — 실시간 서버 검증 코어
 * 5단계: ① 형식·프로토콜 ② 도메인·SSRF ③ 단축 URL ④ 실제 접속 ⑤ 공식 도메인 대조
 */

const net = require('net');
const dns = require('dns').promises;
const agentsData = require('../../data/agents.json');

const FETCH_TIMEOUT_MS = 6000;
const MAX_REDIRECTS = 5;
const MAX_BYTES = 96 * 1024;
const MAX_URL_LENGTH = 2048;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 InviteHubBot/1.0 (+https://ai-invite-hub-two.vercel.app/methodology/)';

// 단축 URL · 링크 모음 서비스 (호스트 또는 상위 도메인 기준으로 차단)
const SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'url.kr', 'han.gl', 'is.gd', 'rebrand.ly', 'shorturl.at',
  's.id', 'linktr.ee', 'buly.kr', 'me2.kr', 'vo.la', 'bit.do', 'cut.ly', 'ow.ly', 'rb.gy', 't.ly',
  'tiny.cc', 'da.gd', 'qr.ae', 'adf.ly', 'v.gd', 'clck.ru', 'url.me', 'kko.to', 'lnk.to', 'link.kakao.com',
  'apple.co', 'spoti.fi', 'amzn.to', 'youtu.be', 'shrtco.de', 'cutt.ly', 'shorturl.asia', 'urlz.fr', 'qps.ru'
]);

// 카탈로그 공식 도메인 화이트리스트
const AGENTS = agentsData.agents || [];
const OFFICIAL = new Map(); // normalized host -> agent
function stripWww(h) { return String(h || '').toLowerCase().replace(/\.$/, '').replace(/^www\./, ''); }
for (const a of AGENTS) {
  const hosts = [a.domain, new URL(a.url).hostname].concat(a.aliases || []);
  for (const h of hosts) {
    const n = stripWww(h);
    if (!n) continue;
    if (!OFFICIAL.has(n) || a.domain === n) OFFICIAL.set(n, a);
  }
}

function matchOfficial(host) {
  const h = stripWww(host);
  if (!h) return null;
  if (OFFICIAL.has(h)) return OFFICIAL.get(h);
  // 서브도메인 허용 (예: docs.manus.im)
  const parts = h.split('.');
  for (let i = 1; i < parts.length - 1; i++) {
    const parent = parts.slice(i).join('.');
    if (OFFICIAL.has(parent)) return OFFICIAL.get(parent);
  }
  return null;
}

function isShortener(host) {
  const h = stripWww(host);
  if (SHORTENERS.has(h)) return true;
  const parts = h.split('.');
  for (let i = 1; i < parts.length - 1; i++) {
    if (SHORTENERS.has(parts.slice(i).join('.'))) return true;
  }
  return false;
}

function ipv4ToInt(ip) {
  const p = ip.split('.').map(Number);
  if (p.length !== 4 || p.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return ((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3];
}
function inV4(ipInt, base, bits) {
  const b = ipv4ToInt(base);
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return ((ipInt & mask) >>> 0) === ((b & mask) >>> 0);
}
const V4_BLOCKS = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]
];
function isPrivateIPv4(ip) {
  const n = ipv4ToInt(ip);
  if (n === null) return true;
  for (const [base, bits] of V4_BLOCKS) if (inV4(n, base, bits)) return true;
  return false;
}
function expandIPv6(ip) {
  let s = ip.toLowerCase();
  const zone = s.indexOf('%');
  if (zone !== -1) s = s.slice(0, zone);
  if (s.indexOf('.') !== -1) {
    // ::ffff:1.2.3.4 형태
    const last = s.split(':').pop();
    if (net.isIPv4(last)) {
      const p = last.split('.').map(Number);
      const hi = ((p[0] << 8) | p[1]).toString(16);
      const lo = ((p[2] << 8) | p[3]).toString(16);
      s = s.slice(0, s.length - last.length) + hi + ':' + lo;
    }
  }
  const halves = s.split('::');
  let head = halves[0] ? halves[0].split(':') : [];
  let tail = halves.length > 1 && halves[1] ? halves[1].split(':') : [];
  if (halves.length > 1) {
    const fill = 8 - head.length - tail.length;
    head = head.concat(new Array(Math.max(fill, 0)).fill('0')).concat(tail);
  }
  while (head.length < 8) head.push('0');
  return head.map(h => parseInt(h || '0', 16)).map(n => (isNaN(n) ? 0 : n));
}
function isPrivateIPv6(ip) {
  const g = expandIPv6(ip);
  if (g.length !== 8) return true;
  const all0 = g.every(x => x === 0);
  if (all0) return true; // ::
  if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0 && g[6] === 0 && g[7] === 1) return true; // ::1
  if ((g[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 ULA
  if ((g[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((g[0] & 0xff00) === 0xff00) return true; // multicast
  if (g[0] === 0x2001 && g[1] === 0x0db8) return true; // documentation
  // IPv4-mapped ::ffff:0:0/96 and NAT64 64:ff9b::/96, IPv4-compatible
  const v4FromTail = () => `${(g[6] >> 8) & 255}.${g[6] & 255}.${(g[7] >> 8) & 255}.${g[7] & 255}`;
  const mapped = g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && (g[5] === 0xffff || g[5] === 0);
  if (mapped) return isPrivateIPv4(v4FromTail());
  if (g[0] === 0x0064 && g[1] === 0xff9b && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0) return isPrivateIPv4(v4FromTail());
  return false;
}
function isPrivateAddress(ip) {
  const v = net.isIP(ip);
  if (v === 4) return isPrivateIPv4(ip);
  if (v === 6) return isPrivateIPv6(ip);
  return true;
}

function normalizeUrl(u) {
  // 저장 시 중복 판정에 쓰는 정규화: 호스트 소문자, 트래킹 파라미터 제거, 조각 제거, 끝 슬래시 정리
  const x = new URL(u);
  const host = x.hostname.toLowerCase().replace(/\.$/, '');
  const drop = new Set(['gclid', 'fbclid', 'igshid', 'mc_cid', 'mc_eid']);
  const params = [];
  for (const [k, v] of x.searchParams.entries()) {
    const lk = k.toLowerCase();
    if (lk.startsWith('utm_') || drop.has(lk)) continue;
    params.push([k, v]);
  }
  params.sort((a, b) => (a[0] + '=' + a[1]).localeCompare(b[0] + '=' + b[1]));
  const qs = params.length ? '?' + params.map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v)).join('&') : '';
  let path = x.pathname.replace(/\/{2,}/g, '/');
  if (path.length > 1) path = path.replace(/\/+$/, '');
  if (path === '/') path = '';
  const port = x.port && x.port !== '443' ? ':' + x.port : '';
  return 'https://' + host + port + path + qs;
}

async function resolveHost(host) {
  return Promise.race([
    dns.lookup(host, { all: true, verbatim: true }),
    new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error('dns_timeout'), { code: 'ETIMEOUT' })), 3000))
  ]);
}

function baseResult(url) {
  return {
    ok: false,
    verdict: 'rejected',
    reason: null,
    status: null,
    url: url || '',
    normalizedUrl: '',
    finalUrl: '',
    finalDomain: '',
    title: '',
    contentType: '',
    official: false,
    agentId: '',
    agentName: '',
    message: '',
    checks: [],
    checkedAt: new Date().toISOString()
  };
}

const CHECKS = [
  ['format', '형식·프로토콜'],
  ['host', '도메인·SSRF'],
  ['shortener', '단축 URL'],
  ['fetch', '실제 접속'],
  ['official', '공식 도메인 대조']
];
function makeChecks(overrides) {
  return CHECKS.map(([key, label]) => {
    const o = (overrides && overrides[key]) || {};
    return { key, label, state: o.state || 'skip', detail: o.detail || '진행하지 않음' };
  });
}
function finish(r, overrides) {
  r.checks = makeChecks(overrides);
  if (!r.verdict || r.verdict === 'rejected') r.verdict = 'rejected';
  return r;
}

function extractTitle(html) {
  if (!html) return '';
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  let t = m ? m[1] : '';
  if (!t) {
    const og = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
    if (og) t = og[1];
  }
  t = decodeEntities(t).replace(/\s+/g, ' ').trim();
  return t.slice(0, 140);
}
function decodeEntities(s) {
  return String(s || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch (e) { return ''; } })
    .replace(/&#(\d+);/g, (_, d) => { try { return String.fromCodePoint(parseInt(d, 10)); } catch (e) { return ''; } })
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
}
function hostOf(u) {
  try { return new URL(u).hostname.toLowerCase().replace(/\.$/, ''); } catch (e) { return ''; }
}

async function verifyUrl(rawInput) {
  const r = baseResult(typeof rawInput === 'string' ? rawInput.trim() : '');
  const overrides = {};
  const fail = (reason, message, extra) => {
    r.ok = false; r.verdict = 'rejected'; r.reason = reason; r.message = message;
    if (extra) Object.assign(r, extra);
    return finish(r, overrides);
  };

  // ---------- ① 형식·프로토콜 ----------
  const input = r.url;
  if (!input || input.length > MAX_URL_LENGTH) {
    overrides.format = { state: 'fail', detail: input ? '2,048자를 넘음' : '주소가 비어 있음' };
    return fail('invalid_url', '주소를 다시 확인해 주세요. 2,048자를 넘는 주소는 등록할 수 없습니다.');
  }
  if (/[\s\u0000-\u001f\u007f]/.test(input)) {
    overrides.format = { state: 'fail', detail: '공백·제어 문자 포함' };
    return fail('invalid_url', '주소에 공백이나 보이지 않는 문자가 들어 있습니다. 복사한 주소를 다시 확인해 주세요.');
  }
  if (/^http:\/\//i.test(input)) {
    overrides.format = { state: 'fail', detail: 'http:// — https만 허용' };
    return fail('bad_protocol', 'https:// 주소만 등록할 수 있습니다. http:// 주소는 중간에 내용이 바뀔 수 있어 차단합니다.');
  }
  if (!/^https:\/\//i.test(input)) {
    overrides.format = { state: 'fail', detail: 'https://로 시작하지 않음' };
    return fail('bad_protocol', 'https://로 시작하는 전체 주소만 등록할 수 있습니다.');
  }
  let u;
  try { u = new URL(input); } catch (e) {
    overrides.format = { state: 'fail', detail: '주소 형식 오류' };
    return fail('invalid_url', '주소 형식이 올바르지 않습니다. https://를 포함한 전체 주소를 넣어 주세요.');
  }
  if (u.protocol !== 'https:') {
    overrides.format = { state: 'fail', detail: 'https 프로토콜이 아님' };
    return fail('bad_protocol', 'https:// 주소만 등록할 수 있습니다.');
  }
  if (u.username || u.password) {
    overrides.format = { state: 'fail', detail: '아이디·비밀번호 포함' };
    return fail('credentials', '아이디나 비밀번호가 들어간 주소는 등록할 수 없습니다.');
  }
  if (u.port && u.port !== '443') {
    overrides.format = { state: 'fail', detail: '포트 ' + u.port + ' 사용' };
    return fail('port', '기본 포트(443) 외의 포트가 붙은 주소는 등록할 수 없습니다.');
  }
  const host = u.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || host.length > 253 || host.indexOf('.') === -1 || host.endsWith('.') || /[^a-z0-9.-]/.test(host) || host.indexOf('..') !== -1) {
    overrides.format = { state: 'fail', detail: '호스트 형식 오류' };
    return fail('invalid_url', '도메인 주소가 올바르지 않습니다.');
  }
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.home.arpa')) {
    overrides.format = { state: 'fail', detail: '내부 전용 호스트' };
    return fail('ssrf', '내부 네트워크에서만 쓰는 주소라 차단했습니다.');
  }
  overrides.format = { state: 'pass', detail: 'https · 기본 포트 · 형식 정상' };

  // ---------- IP 리터럴 / 단축 URL ----------
  if (net.isIP(host) || /^\[.*\]$/.test(u.hostname) || /^\d+(\.\d+){3}$/.test(host) || /^0x[0-9a-f]+/i.test(host)) {
    overrides.host = { state: 'fail', detail: 'IP 주소 직접 입력' };
    return fail('ip_literal', 'IP 주소를 직접 적은 링크는 등록할 수 없습니다. 도메인 주소를 넣어 주세요.');
  }

  // ---------- ② 도메인·SSRF (DNS 해석) ----------
  let addrs;
  try {
    addrs = await resolveHost(host);
  } catch (e) {
    overrides.host = { state: 'fail', detail: 'DNS 조회 실패' };
    return fail('dns_error', '도메인을 찾을 수 없습니다. 주소를 다시 확인해 주세요.');
  }
  if (!addrs || !addrs.length) {
    overrides.host = { state: 'fail', detail: 'DNS 결과 없음' };
    return fail('dns_error', '도메인을 찾을 수 없습니다. 주소를 다시 확인해 주세요.');
  }
  const ips = addrs.map(a => a.address);
  if (ips.some(isPrivateAddress)) {
    overrides.host = { state: 'fail', detail: '사설·내부 IP로 해석됨' };
    return fail('ssrf', '사설·내부 네트워크 주소로 연결되는 링크라 차단했습니다.');
  }
  overrides.host = { state: 'pass', detail: ips.length + '개 공인 IP 확인' };

  // ---------- ③ 단축 URL ----------
  if (isShortener(host)) {
    overrides.shortener = { state: 'fail', detail: '단축 URL 서비스' };
    return fail('shortener', '단축 URL은 최종 목적지를 서버가 추적할 수 없어 등록을 막습니다. 원래 주소를 넣어 주세요.');
  }
  overrides.shortener = { state: 'pass', detail: '단축 URL 아님' };

  // ---------- ④ 실제 접속 (수동 리디렉션, 최대 5회, 전체 6초) ----------
  const startedAt = Date.now();
  const deadline = startedAt + FETCH_TIMEOUT_MS;
  let current = new URL(input);
  let status = 0;
  let contentType = '';
  let bodyText = '';
  let hops = 0;
  let finalUrl = current.href;

  while (true) {
    const remain = deadline - Date.now();
    if (remain <= 20) {
      overrides.fetch = { state: 'fail', detail: '6초 타임아웃' };
      return fail('timeout', '6초 안에 응답하지 않아 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    }
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), remain);
    let res;
    try {
      res = await fetch(current.href, {
        method: 'GET',
        redirect: 'manual',
        signal: ctrl.signal,
        headers: {
          'User-Agent': UA,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7'
        }
      });
    } catch (e) {
      clearTimeout(to);
      if (e && (e.name === 'AbortError' || e.name === 'TimeoutError')) {
        overrides.fetch = { state: 'fail', detail: '6초 타임아웃' };
        return fail('timeout', '6초 안에 응답하지 않아 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      }
      overrides.fetch = { state: 'fail', detail: '연결 실패' };
      return fail('network_error', '서버가 이 주소에 연결하지 못했습니다. TLS 설정이나 주소를 확인해 주세요.');
    }

    status = res.status;
    finalUrl = current.href;

    if (status >= 300 && status < 400) {
      const loc = res.headers.get('location');
      try { if (res.body) await res.body.cancel(); } catch (e) {}
      clearTimeout(to);
      if (!loc) {
        overrides.fetch = { state: 'fail', detail: 'HTTP ' + status + ' — 이동할 위치 없음' };
        return fail('http_error', '상대 서버가 빈 리디렉션으로 응답했습니다 (HTTP ' + status + ').', { status });
      }
      hops += 1;
      if (hops > MAX_REDIRECTS) {
        overrides.fetch = { state: 'fail', detail: '리디렉션 ' + MAX_REDIRECTS + '회 초과' };
        return fail('too_many_redirects', '리디렉션이 ' + MAX_REDIRECTS + '회를 넘어 확인을 멈췄습니다.');
      }
      let next;
      try { next = new URL(loc, current); } catch (e) {
        overrides.fetch = { state: 'fail', detail: '리디렉션 주소 오류' };
        return fail('http_error', '리디렉션 주소가 올바르지 않습니다.', { status });
      }
      if (next.protocol !== 'https:') {
        overrides.fetch = { state: 'fail', detail: 'https가 아닌 곳으로 리디렉션' };
        return fail('bad_protocol', 'https가 아닌 주소로 넘어가는 링크라 차단했습니다.', { status });
      }
      if (next.username || next.password || (next.port && next.port !== '443')) {
        overrides.fetch = { state: 'fail', detail: '리디렉션 대상 형식 차단' };
        return fail('invalid_url', '리디렉션 대상 주소 형식이 안전하지 않아 차단했습니다.', { status });
      }
      const nh = next.hostname.toLowerCase().replace(/\.$/, '');
      if (net.isIP(nh) || isShortener(nh)) {
        overrides.shortener = { state: 'fail', detail: '단축 URL로 리디렉션됨' };
        overrides.fetch = { state: 'fail', detail: '리디렉션 대상 차단' };
        return fail(isShortener(nh) ? 'shortener' : 'ip_literal', '안전하지 않은 주소로 리디렉션되어 차단했습니다.', { status });
      }
      let naddrs;
      try { naddrs = await resolveHost(nh); } catch (e) {
        overrides.fetch = { state: 'fail', detail: '리디렉션 도메인 조회 실패' };
        return fail('dns_error', '리디렉션된 도메인을 찾을 수 없습니다.', { status });
      }
      if (!naddrs || !naddrs.length || naddrs.map(a => a.address).some(isPrivateAddress)) {
        overrides.fetch = { state: 'fail', detail: '리디렉션이 내부 IP로 향함' };
        return fail('ssrf', '사설·내부 네트워크로 넘어가는 리디렉션이라 차단했습니다.', { status });
      }
      current = next;
      continue;
    }

    // 최종 응답 — 본문 일부만 읽는다
    contentType = (res.headers.get('content-type') || '').toLowerCase();
    try {
      if (res.body && /text\/|application\/xhtml|application\/xml/.test(contentType || 'text/')) {
        const reader = res.body.getReader();
        const chunks = [];
        let total = 0;
        const hardStop = Date.now() + 1800;
        while (total < MAX_BYTES) {
          const { done, value } = await Promise.race([
            reader.read(),
            new Promise((_, rej) => setTimeout(() => rej(new Error('body_timeout')), Math.max(50, Math.min(1600, hardStop - Date.now()))))
          ]).catch(() => ({ done: true, value: null }));
          if (done || !value) break;
          chunks.push(value); total += value.length;
        }
        try { await reader.cancel(); } catch (e) {}
        bodyText = new TextDecoder('utf-8', { fatal: false }).decode(concatChunks(chunks)).slice(0, MAX_BYTES);
      } else if (res.body) {
        try { await res.body.cancel(); } catch (e) {}
      }
    } catch (e) { /* 본문을 못 읽어도 상태 코드는 유효 */ }
    clearTimeout(to);
    break;
  }

  const finalHost = hostOf(finalUrl) || host;
  const finalDomain = stripWww(finalHost);
  r.status = status;
  r.finalUrl = finalUrl;
  r.finalDomain = finalDomain;
  r.contentType = contentType;
  r.title = extractTitle(bodyText);

  // ---------- ⑤ 공식 도메인 대조 ----------
  const agent = matchOfficial(finalDomain);
  r.official = !!agent;
  if (agent) { r.agentId = agent.id; r.agentName = agent.name; }

  if (status >= 200 && status < 300) {
    r.ok = true;
    r.verdict = agent ? 'official' : 'new_domain';
    overrides.fetch = { state: 'pass', detail: 'HTTP ' + status + (hops ? ' · 리디렉션 ' + hops + '회' : '') };
    overrides.official = agent
      ? { state: 'pass', detail: '공식 도메인 — ' + agent.name }
      : { state: 'warn', detail: '공식 화이트리스트에 없는 도메인' };
    r.message = agent
      ? '카탈로그에 등록된 ' + agent.name + ' 공식 도메인과 일치합니다. 초대장으로 등록할 수 있습니다.'
      : '접속은 되지만 카탈로그에 없는 외부 도메인입니다. 게시판에는 "신규 도메인" 표시로 올라갑니다.';
    return finish(r, overrides);
  }

  if (status === 403) {
    overrides.fetch = { state: 'warn', detail: 'HTTP 403 — 봇 차단 응답' };
    if (agent) {
      // 공식 도메인은 화이트리스트로 대조해 통과 (명확히 봇 차단으로 표기)
      r.ok = true;
      r.verdict = 'official';
      overrides.official = { state: 'pass', detail: '공식 도메인 — ' + agent.name + ' (봇 차단 403)' };
      r.message = '봇 차단으로 자동 확인 불가 (HTTP 403) — 공식 도메인 화이트리스트 대조로 통과했습니다. 초대장으로 등록할 수 있습니다.';
      return finish(r, overrides);
    }
    overrides.official = { state: 'warn', detail: '공식 화이트리스트에 없는 도메인' };
    return fail('bot_blocked', '봇 차단으로 자동 확인 불가 (HTTP 403). 클라우드플레어 같은 봇 방어에 막혀 페이지를 읽지 못했습니다. 공식 도메인이면 화이트리스트에 올린 뒤 다시 시도해 주세요.', { status, finalUrl, finalDomain });
  }

  if (status === 404 || status === 410) {
    overrides.fetch = { state: 'fail', detail: 'HTTP ' + status + ' — 페이지 없음' };
    return fail('not_found', '페이지를 찾을 수 없습니다 (HTTP ' + status + '). 초대 링크가 만료되었을 수 있습니다.', { status, finalUrl, finalDomain });
  }
  if (status >= 500) {
    overrides.fetch = { state: 'fail', detail: 'HTTP ' + status + ' — 서버 오류' };
    return fail('server_error', '상대 서버에 오류가 나 있습니다 (HTTP ' + status + '). 잠시 후 다시 시도해 주세요.', { status, finalUrl, finalDomain });
  }
  overrides.fetch = { state: 'fail', detail: 'HTTP ' + status + ' — 접근 거부' };
  return fail('http_error', '상대 서버가 요청을 거부했습니다 (HTTP ' + status + ').', { status, finalUrl, finalDomain });
}

function concatChunks(chunks) {
  let len = 0;
  for (const c of chunks) len += c.length;
  const out = new Uint8Array(len);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
}

module.exports = {
  verifyUrl,
  normalizeUrl,
  isPrivateAddress,
  isShortener,
  matchOfficial,
  stripWww,
  SHORTENERS,
  AGENTS,
  MAX_REDIRECTS,
  FETCH_TIMEOUT_MS
};
