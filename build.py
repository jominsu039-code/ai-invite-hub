# -*- coding: utf-8 -*-
"""정적 사이트 생성기 — 초대장 허브 (AI Agent Invite Hub)"""
import json, os, re, html, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "content"))
from guides import GUIDES
from pages import ABOUT, METHODOLOGY, PRIVACY, TERMS, CONTACT

ROOT = os.path.dirname(os.path.abspath(__file__))
BASE = "https://ai-invite-hub-two.vercel.app"
ADS_PUB = "ca-pub-9322237054308441"
LAST_MOD = "2026-12-21"

data = json.load(open(os.path.join(ROOT, "data", "agents.json"), encoding="utf-8"))
AGENTS = data["agents"]
CAT_LABELS = data["categoryLabels"]
WL = json.load(open(os.path.join(ROOT, "data", "official-domains.json"), encoding="utf-8"))

PRICING = {"free": "무료", "freemium": "무료 시작", "paid": "유료", "oss": "오픈소스", "unknown": "요금 확인"}
INVITE = {"open": "공개 가입", "invite": "초대제", "waitlist": "순차 오픈", "sales": "도입 문의", "unknown": "링크 등록 가능"}
CAT_ORDER = ["general", "coding", "work", "creative"]


def e(s):
    return html.escape(str(s), quote=True)


def mono_idx(s):
    h = 0
    for ch in str(s or ""):
        h = (h * 31 + ord(ch)) & 0xFFFFFFFF
    return h % 8


def initial(s):
    s = re.sub(r"^www\.", "", str(s or "?").strip())
    return (s[:1] or "?").upper()


# ------------------------------------------------------------------ shell
LOGO_SVG = """<svg class="brand__mark" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="brg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7FB0FF"/><stop offset=".55" stop-color="#4F8BFF"/><stop offset="1" stop-color="#3EE0C4"/></linearGradient></defs><rect x="2" y="2" width="28" height="28" rx="9" fill="url(#brg)"/><rect x="2.5" y="2.5" width="27" height="27" rx="8.5" fill="none" stroke="rgba(255,255,255,.38)"/><path d="M9.4 16.4l4.3 4.3 9-9.4" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24.4" cy="7.6" r="3" fill="#06101F" stroke="#3EE0C4" stroke-width="1.6"/></svg>"""

ICON_SUN = """<svg class="ic-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>"""
ICON_MOON = """<svg class="ic-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.2A8.2 8.2 0 019.8 4 8.4 8.4 0 1020 14.2z"/></svg>"""

NAV = [
    ("/#agents", "에이전트", "agents"),
    ("/#board", "초대장", "board"),
    ("/guides/", "가이드", "guides"),
    ("/methodology/", "검증 기준", "methodology"),
]


def header(active, is_home=False):
    links = []
    for href, label, key in NAV:
        cur = ' aria-current="page"' if active == key else ""
        links.append(f'<a href="{href}"{cur}>{label}</a>')
    if is_home:
        cta = '<button class="btn btn--primary btn--sm" type="button" data-open-register>링크 등록</button>'
    else:
        cta = '<a class="btn btn--primary btn--sm" href="/#verify">링크 등록</a>'
    return f"""<header class="hdr">
  <div class="wrap hdr__in">
    <a class="brand" href="/" aria-label="초대장 허브 홈">{LOGO_SVG}<span class="brand__name">초대장 허브</span><span class="brand__sub">AI Agent Invite Hub</span></a>
    <nav class="nav" aria-label="주요 메뉴">{''.join(links)}</nav>
    <div class="hdr__tools">
      <button class="icon-btn theme-btn" type="button" data-theme-toggle aria-label="다크 모드로 전환">{ICON_SUN}{ICON_MOON}</button>
      {cta}
    </div>
  </div>
</header>"""


def footer():
    g_links = "".join(f'<li><a href="/guides/{g["slug"]}/">{e(g["title"])}</a></li>' for g in GUIDES[:4])
    return f"""<footer class="ftr">
  <div class="wrap">
    <div class="ftr__grid">
      <div class="ftr__about">
        <a class="brand" href="/">{LOGO_SVG}<span class="brand__name">초대장 허브</span></a>
        <p>실제 출시된 AI 에이전트를 공식 도메인과 함께 정리하고, 서버가 직접 열어 확인한 초대장 링크만 게시하는 독립 디렉터리입니다. 회원가입도, 결제도 없습니다.</p>
      </div>
      <div>
        <h4>서비스</h4>
        <ul>
          <li><a href="/#agents">에이전트 카탈로그</a></li>
          <li><a href="/#board">초대장 게시판</a></li>
          <li><a href="/#verify">링크 검증</a></li>
          <li><a href="/methodology/">검증 기준</a></li>
        </ul>
      </div>
      <div>
        <h4>가이드</h4>
        <ul>
          <li><a href="/guides/">가이드 전체</a></li>
          {g_links}
        </ul>
      </div>
      <div>
        <h4>정책</h4>
        <ul>
          <li><a href="/about/">소개</a></li>
          <li><a href="/privacy/">개인정보처리방침</a></li>
          <li><a href="/terms/">이용약관</a></li>
          <li><a href="/contact/">문의</a></li>
        </ul>
      </div>
    </div>
    <div class="ftr__bottom">
      <span>© 2026 초대장 허브 · AI Agent Invite Hub</span>
      <span>운영 하오딘(HAODIN) · 기준 {LAST_MOD.replace('-', '. ')}</span>
    </div>
  </div>
</footer>"""


def head(title, desc, canonical, jsonld=None, extra=""):
    ld = ""
    if jsonld:
        ld = '<script type="application/ld+json">' + json.dumps(jsonld, ensure_ascii=False) + "</script>\n"
    return f"""<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{e(canonical)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="초대장 허브 · AI Agent Invite Hub">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{e(canonical)}">
<meta property="og:locale" content="ko_KR">
<meta name="twitter:card" content="summary">
<meta name="google-adsense-account" content="{ADS_PUB}">
<meta name="theme-color" content="#050608">
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<link rel="stylesheet" href="/assets/style.css">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<script>(function(){{try{{var t=localStorage.getItem('aih-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}}catch(e){{}}}})();</script>
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={ADS_PUB}" crossorigin="anonymous"></script>
<script src="/assets/app.js" defer></script>
{ld}{extra}</head>"""


def shell(title, desc, path, body, jsonld=None, active="home", is_home=False, extra_head="", body_class=""):
    canonical = BASE + path
    cls = f' class="{body_class}"' if body_class else ""
    return (head(title, desc, canonical, jsonld, extra_head)
            + f'\n<body{cls}>\n<a class="skip" href="#main">본문으로 건너뛰기</a>\n'
            + header(active, is_home) + "\n" + body + "\n" + footer() + "\n</body>\n</html>\n")


ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>'
ICON_LINK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4.5 4.5 0 006.4 0l3-3a4.5 4.5 0 00-6.4-6.4l-1.2 1.2"/><path d="M14 10a4.5 4.5 0 00-6.4 0l-3 3a4.5 4.5 0 006.4 6.4l1.2-1.2"/></svg>'
ICON_SHIELD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5.5c0 4.3-2.9 7.6-7 9.5-4.1-1.9-7-5.2-7-9.5V6l7-3z"/><path d="M9 12l2.2 2.2L15.2 10"/></svg>'
ICON_GRID = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2"/></svg>'
ICON_LIST = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 6.5h16M4 12h16M4 17.5h16"/></svg>'
ICON_INBOX = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 13l2.5-7h11L20 13v5a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 18v-5z"/><path d="M4 13h4.5l1.2 2.2h4.6L15.5 13H20"/></svg>'
ICON_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true" width="18" height="18"><path d="M6 6l12 12M18 6L6 18"/></svg>'
ICON_CHECK_SM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2 8.8-9.2"/></svg>'
ICON_CORE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.6l7.2 3v5.7c0 4.4-2.9 7.8-7.2 9.7-4.3-1.9-7.2-5.3-7.2-9.7V5.6l7.2-3z"/><path d="M8.7 12l2.3 2.3 4.3-4.6"/></svg>'


# ------------------------------------------------------------------ index
def agent_card(a):
    cat_label = CAT_LABELS[a["category"]]
    price_label = PRICING.get(a["pricing"], PRICING["unknown"])
    inv_label = INVITE.get(a["invite"], INVITE["unknown"])
    pt_cls = {"free": "tag--free", "freemium": "tag--free", "oss": "tag--open", "paid": "tag--paid"}.get(a["pricing"], "tag--unknown")
    it_cls = "tag--invite" if a["invite"] in ("invite", "waitlist") else ("tag--unknown" if a["invite"] == "unknown" else "tag--open")
    search = " ".join([a["name"], a.get("nameKo", ""), a["domain"], a["tagline"], cat_label, price_label, inv_label, a.get("caution", "")]).lower()
    ko = f'<span class="ko">{e(a["nameKo"])}</span>' if a.get("nameKo") else ""
    return f"""<li class="acard" data-id="{e(a['id'])}" data-cat="{e(a['category'])}" data-search="{e(search)}">
  <div class="acard__top"><span class="mono-av m{mono_idx(a['domain'])}" aria-hidden="true">{e(initial(a['domain']))}</span><div class="acard__id"><div class="acard__name">{e(a['name'])} {ko}</div><div class="acard__domain">{e(a['domain'])}</div></div></div>
  <p class="acard__tag">{e(a['tagline'])}</p>
  <p class="acard__safety">{ICON_SHIELD}<span>{e(a['caution'])}</span></p>
  <div class="acard__foot"><span class="tag {pt_cls}">{e(price_label)}</span><span class="tag {it_cls}">{e(inv_label)}</span><div class="acard__actions"><a class="linkbtn" href="{e(a['url'])}" target="_blank" rel="noopener noreferrer nofollow">바로가기 ↗</a><button class="linkbtn linkbtn--accent" type="button" data-open-register data-agent="{e(a['id'])}" data-url="{e(a['url'])}">초대장 등록</button></div></div>
</li>"""


def build_index():
    total = len(AGENTS)
    cards = "\n".join(agent_card(a) for a in AGENTS)
    counts = {c: sum(1 for a in AGENTS if a["category"] == c) for c in CAT_ORDER}
    tabs = f'<button class="tab" type="button" role="tab" aria-selected="true" data-cat="all">전체 <span class="n">{total}</span></button>'
    for c in CAT_ORDER:
        tabs += f'<button class="tab" type="button" role="tab" aria-selected="false" data-cat="{c}">{e(CAT_LABELS[c])} <span class="n">{counts[c]}</span></button>'

    options = "".join(f'<option value="{e(a["id"])}">{e(a["name"])} — {e(a["domain"])}</option>' for a in AGENTS)
    mini = json.dumps([{"id": a["id"], "name": a["name"], "domain": a["domain"], "url": a["url"]} for a in AGENTS], ensure_ascii=False, separators=(",", ":"))

    guide_cards = ""
    for i, g in enumerate(GUIDES[:6]):
        guide_cards += f"""<a class="gcard" href="/guides/{g['slug']}/"><span class="gcard__no">{i+1:02d} · {e(g['cat'])}</span><h3 class="gcard__title">{e(g['title'])}</h3><p class="gcard__ex">{e(g['desc'])}</p><span class="gcard__meta"><span>{e(g['date'].replace('-', '.'))}</span><span>읽는 시간 {g['minutes']}분</span></span></a>"""

    # 3D 플로팅 쇼케이스 카드 (실제 수록 에이전트 — 코너 4 + 좌우 중단 2)
    by_id = {a["id"]: a for a in AGENTS}
    ocards = ""
    for i, aid in enumerate(["pickle", "manus", "comet", "click", "cursor", "devin"]):
        a = by_id.get(aid)
        if not a:
            continue
        mid = " ocard--mid" if i in (2, 3) else ""
        ocards += (f'<div class="ocard{mid}" data-i="{i}"><span class="orb m{mono_idx(a["domain"])}"><span>{e(initial(a["domain"]))}</span></span>'
                   f'<span class="ocard__txt"><b>{e(a["name"])}</b><small>{e(a["domain"])}</small></span>'
                   f'<span class="ocard__ok">{ICON_CHECK_SM}</span></div>')

    # 벤토 — 카테고리 미니 바 차트 · 5단계 파이프라인
    maxc = max(counts.values()) or 1
    catbars = ""
    for c in CAT_ORDER:
        w = max(10, round(counts[c] / maxc * 100))
        catbars += (f'<div class="catbar"><span class="catbar__l">{e(CAT_LABELS[c])}</span>'
                    f'<span class="catbar__track"><i style="--w:{w}%"></i></span><span class="catbar__n">{counts[c]}</span></div>')
    pipe_items = [("01", "HTTPS", "형식·프로토콜"), ("02", "SSRF", "사설 IP 차단"), ("03", "단축 차단", "39종 URL"), ("04", "200 OK", "실제 접속 6초"), ("05", "공식 도메인", "화이트리스트 112")]
    pipe_html = "".join(f'<li class="pipe__n" style="--i:{i}"><i>{no}</i><b>{lab}</b><small>{sub}</small></li>' for i, (no, lab, sub) in enumerate(pipe_items))
    g0, g1 = GUIDES[0], GUIDES[1]

    body = f"""<main id="main">
<section class="hero" id="top">
  <canvas class="hero__aurora" id="auroraCanvas" aria-hidden="true"></canvas>
  <div class="hero__dots" aria-hidden="true"></div>
  <div class="hero__grain" aria-hidden="true"></div>
  <div class="wrap hero__wrap">
    <div class="hero__grid">
      <div class="hero__copy">
        <div class="hero__head">
          <span class="kicker"><span class="dot"></span>AI AGENT INVITE HUB<span class="kicker__sep"></span><span class="kicker__meta">기준 2026. 12. 21 · {total}개 수록</span></span>
          <h1>초대장 링크는,<br><span class="accent">검증된 것만.</span></h1>
          <p class="hero__sub">실제 출시된 AI 에이전트 <b>{total}종</b>을 공식 도메인과 함께 정리했습니다. 초대장 링크를 붙여넣으면 <b>5단계 실시간 검증</b>을 거쳐, 서버가 직접 열어 확인한 것만 게시판에 올라갑니다.</p>
        </div>

        <div class="verify" id="verify">
          <div class="verify__head">
            <span class="verify__title"><span class="dot"></span>실시간 링크 검증</span>
            <span class="verify__ep">POST /api/verify · timeout 6s</span>
          </div>
          <form class="verify__form" id="verifyForm" novalidate>
            <div class="verify__field">{ICON_LINK}<label class="sr-only" for="verifyInput">초대장 링크 주소</label><input class="verify__input" id="verifyInput" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://... 초대장 링크를 붙여넣으세요" aria-describedby="verifyHint"></div>
            <button class="btn btn--accent" id="verifyBtn" type="submit">5단계 검증</button>
          </form>
          <div class="verify__foot" id="verifyHint">
            <span>빠른 예시</span>
            <button type="button" class="chip-btn" data-example="https://manus.im">https://manus.im</button>
            <button type="button" class="chip-btn" data-example="https://clickapp.io">https://clickapp.io</button>
            <button type="button" class="chip-btn" data-example="https://bit.ly/invite-example">차단 예시 · bit.ly</button>
            <span class="verify__note">https 필수 · SSRF 차단 · 리디렉션 최대 5회</span>
          </div>
          <div class="verify__panel" id="verifyPanel" aria-live="polite">
            <ol class="steps" id="verifySteps"></ol>
            <div class="verdict" id="verdict">
              <div class="verdict__top">
                <div>
                  <div class="verdict__badge"><span class="dot"></span><span id="verdictBadge"></span></div>
                  <p class="verdict__msg" id="verdictMsg"></p>
                </div>
                <span class="verdict__code mono" id="verdictCode"></span>
              </div>
              <dl class="verdict__meta">
                <div class="vmeta"><dt>최종 도메인</dt><dd class="mono" id="vFinalDomain">—</dd></div>
                <div class="vmeta"><dt>HTTP 상태</dt><dd class="mono" id="vStatus">—</dd></div>
                <div class="vmeta"><dt>페이지 제목</dt><dd id="vTitle">—</dd></div>
                <div class="vmeta"><dt>공식 도메인 대조</dt><dd id="vOfficial">—</dd></div>
              </dl>
              <div class="verdict__actions">
                <button type="button" class="btn btn--primary btn--sm" id="verdictRegister" hidden>이 링크로 초대장 등록</button>
                <a class="btn btn--sm" id="verdictOpen" href="#" target="_blank" rel="noopener noreferrer nofollow" hidden>사이트 열기 ↗</a>
                <span class="verdict__code mono" id="vTime" style="border:0;padding:0;margin-left:auto"></span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="hero__showcase" aria-hidden="true">
        <div class="stage" id="stage">
          <div class="stage__halo"></div>
          <div class="stage__tilt" id="stageTilt">
            <div class="orbit" id="orbit">
              <span class="orbit__path orbit__path--a"></span>
              <span class="orbit__path orbit__path--b"></span>
              <div class="orbit__core">
                <span class="core__ring"></span>
                <span class="core__disc">{ICON_CORE}<b>VERIFIED</b><small>5-STAGE · LIVE</small></span>
              </div>
              {ocards}
            </div>
            <span class="stage__chip stage__chip--a">HTTP 200</span>
            <span class="stage__chip stage__chip--b">official: true</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

<section class="bento-sec" id="overview" aria-label="서비스 현황">
  <div class="wrap">
    <div class="bento-head">
      <span class="kicker kicker--accent">PLATFORM · AT A GLANCE</span>
      <span class="bento-head__note">실시간 상태 · 2026. 12. 21</span>
    </div>
    <div class="bento">
      <a class="bx b-catalog" href="#agents" data-spot>
        <div class="bx__top"><span class="bx__k">CATALOG · {total} AGENTS</span><span class="bx__arrow" aria-hidden="true">↗</span></div>
        <div class="bx__big"><span class="num">{total}</span><span class="unit">종</span></div>
        <h3 class="bx__t">출시된 AI 에이전트 전수 카탈로그</h3>
        <p class="bx__d">공식 도메인을 하나씩 직접 열어 확인했습니다. 네 갈래 카테고리와 검색으로 좁혀 보세요.</p>
        <div class="catbars" aria-hidden="true">{catbars}</div>
      </a>
      <div class="bx b-pipe" data-spot>
        <div class="bx__top"><span class="bx__k">VERIFY PIPELINE</span><span class="b-pipe__tag"><span class="dot"></span>LIVE</span></div>
        <h3 class="bx__t">5단계 서버 검증 파이프라인</h3>
        <p class="bx__d">링크가 게시되기 전에 서버가 다섯 단계를 차례로 확인합니다. 하나라도 걸리면 등록되지 않습니다.</p>
        <ol class="pipe" aria-label="검증 5단계">{pipe_html}</ol>
      </div>
      <div class="bx b-wl" data-spot>
        <div class="bx__top"><span class="bx__k">WHITELIST</span></div>
        <div class="bx__big sm"><span class="num">{len(WL)}</span><span class="unit">개</span></div>
        <h3 class="bx__t">공식 도메인 화이트리스트</h3>
        <p class="bx__d">별칭까지 포함해 최종 도착 도메인을 대조합니다.</p>
      </div>
      <div class="bx b-db" id="dbTile" data-spot>
        <div class="bx__top"><span class="bx__k">LIVE DB</span></div>
        <div class="dbstat"><span class="pulse" aria-hidden="true"></span><span class="dbstat__t" id="dbStatus">연결 확인 중…</span></div>
        <div class="dbstat__n"><b id="statInvites">0</b><span>확인된 초대장 게시 중</span></div>
        <p class="dbstat__s">Supabase · public.ai_invites</p>
      </div>
      <div class="bx b-block" data-spot>
        <div class="bx__top"><span class="bx__k">BLOCKED</span></div>
        <div class="bx__big sm"><span class="num">39</span><span class="unit">종</span></div>
        <h3 class="bx__t">단축 URL 자동 차단</h3>
        <p class="bx__d">bit.ly · tinyurl · t.co 등은 최종 목적지를 추적할 수 없어 막습니다.</p>
      </div>
      <div class="bx b-guides" data-spot>
        <div class="bx__top"><span class="bx__k">GUIDES · {len(GUIDES)}편</span><a class="bx__arrow" href="/guides/" aria-label="가이드 전체 보기">↗</a></div>
        <h3 class="bx__t" style="margin-top:14px">읽어 두면 덜 헤매는 가이드</h3>
        <ul class="b-guides__list"><li><a href="/guides/{g0['slug']}/"><span>{e(g0['title'])}</span></a></li><li><a href="/guides/{g1['slug']}/"><span>{e(g1['title'])}</span></a></li></ul>
        <a class="b-guides__more" href="/guides/">가이드 전체 보기 →</a>
      </div>
    </div>
  </div>
</section>

<section class="section" id="agents">
  <div class="wrap">
    <div class="sec-head">
      <div class="sec-head__copy">
        <span class="kicker kicker--accent">DIRECTORY · 2026. 12.</span>
        <h2>출시된 AI 에이전트 전수 카탈로그</h2>
        <p class="desc">공식 도메인을 하나씩 직접 열어 확인한 {total}종입니다. 카테고리와 검색으로 좁혀 보고, 카드의 ‘초대장 등록’으로 링크를 바로 올릴 수 있습니다.</p>
      </div>
    </div>
    <div class="toolbar">
      <div class="search">{ICON_SEARCH}<label class="sr-only" for="catalogSearch">에이전트 검색</label><input id="catalogSearch" type="search" placeholder="이름 · 도메인 · 기능 검색" autocomplete="off"><kbd>⌘K</kbd></div>
      <div class="viewtoggle" role="group" aria-label="보기 방식">
        <button type="button" data-view-btn="grid" aria-pressed="true" aria-label="그리드 보기">{ICON_GRID}</button>
        <button type="button" data-view-btn="list" aria-pressed="false" aria-label="리스트 보기">{ICON_LIST}</button>
      </div>
    </div>
    <div class="filterbar">
      <div class="tabs" role="tablist" aria-label="카테고리"><span class="tabs__pill" aria-hidden="true"></span>{tabs}</div>
      <div class="resultbar"><span><b id="catalogCount">{total}</b>개 표시 중</span><span class="resultbar__sub">공식 도메인 기준 · 2026. 12. 21 확인</span></div>
    </div>
    <div class="catalog" id="catalog" data-view="grid">
      <ul class="catalog__list">
{cards}
      </ul>
      <div class="emptyfilter" id="emptyFilter">조건에 맞는 에이전트가 없습니다. 검색어를 지우거나 다른 카테고리를 눌러 보세요.</div>
    </div>
  </div>
</section>

<section class="section" id="board">
  <div class="wrap">
    <div class="sec-head">
      <div class="sec-head__copy">
        <span class="kicker kicker--accent">LIVE BOARD</span>
        <h2>실시간 확인된 초대장</h2>
        <p class="desc">게시판의 링크는 모두 서버가 직접 열어 5단계 검증을 통과한 것입니다. 가짜 코드를 채워 넣지 않았기 때문에, 아직 아무것도 없으면 비어 있는 게 정상입니다.</p>
      </div>
      <div class="sec-head__side">
        <button type="button" class="btn btn--sm" id="boardRefresh">새로고침</button>
        <button type="button" class="btn btn--primary btn--sm" data-open-register>첫 링크 등록</button>
      </div>
    </div>
    <div class="board__meta"><span class="live" id="boardLive"><span class="dot"></span>15초마다 자동 확인</span><span id="boardMeta">불러오는 중…</span></div>
    <div class="board">
      <ul class="board__list" id="boardList" aria-live="polite"></ul>
      <div class="board__state" id="boardEmpty">
        <div class="board__icon">{ICON_INBOX}</div>
        <h3>아직 등록된 확인된 초대장이 없습니다 — 첫 링크를 등록해 주세요.</h3>
        <p>초대 링크를 올리면 서버가 https 형식, 사설 IP(SSRF), 단축 URL, 실제 HTTP 응답, 공식 도메인을 차례대로 확인한 뒤 게시합니다. 통과하지 못한 링크는 올라가지 않습니다.</p>
        <button type="button" class="btn btn--primary" data-open-register>초대장 링크 등록하기</button>
      </div>
    </div>
  </div>
</section>

<section class="section" id="guides">
  <div class="wrap">
    <div class="sec-head">
      <div class="sec-head__copy">
        <span class="kicker kicker--accent">GUIDES</span>
        <h2>읽어 두면 덜 헤매는 가이드</h2>
        <p class="desc">초대 링크 안전 점검부터 에이전트 비교, 무료 한도 정리, 권한 체크리스트까지 직접 작성한 가이드입니다.</p>
      </div>
      <div class="sec-head__side"><a class="btn btn--sm" href="/guides/">가이드 전체 보기</a></div>
    </div>
    <div class="gcards">{guide_cards}</div>
  </div>
</section>

<section class="cta-sec" aria-label="초대장 등록">
  <div class="wrap">
    <div class="cta">
      <div class="cta__in">
        <div><h2>초대장 링크가 있나요?</h2><p>5단계 검증을 통과하면 바로 게시판에 올라갑니다. 단축 URL이나 사설 주소로 향하는 링크는 등록되지 않습니다.</p></div>
        <button class="btn btn--primary" type="button" data-open-register>링크 등록하기</button>
      </div>
    </div>
  </div>
</section>
</main>

<dialog class="modal" id="registerDialog" aria-labelledby="regTitle">
  <div class="modal__in">
    <div class="modal__head">
      <div><h3 id="regTitle">초대장 링크 등록</h3><p>등록 버튼을 누르면 서버가 링크를 처음부터 다시 검증합니다. 통과한 링크만 게시판에 올라갑니다.</p></div>
      <button type="button" class="modal__close" data-close-modal aria-label="닫기">{ICON_X}</button>
    </div>
    <form class="frm" id="registerForm" novalidate>
      <div class="field"><label for="regUrl">초대장 링크 <span class="opt">필수</span></label><input id="regUrl" type="url" inputmode="url" placeholder="https://..." autocomplete="off" spellcheck="false" required><p class="hint">https:// 주소만 가능합니다. 단축 URL(bit.ly 등)과 IP 주소는 등록할 수 없습니다.</p></div>
      <div class="field"><label for="regAgent">에이전트 <span class="opt">선택</span></label><select id="regAgent"><option value="">선택 안 함 — 링크로 자동 판별</option>{options}</select></div>
      <div class="field-row">
        <div class="field"><label for="regScope">공유 범위</label><select id="regScope"><option value="public">누구나 사용 가능</option><option value="once">1회용</option><option value="friends">지인에게만</option></select></div>
        <div class="field"><label for="regRemaining">남은 초대 수 <span class="opt">선택</span></label><input id="regRemaining" type="number" min="0" max="99" inputmode="numeric" placeholder="예: 3"></div>
      </div>
      <div class="field"><label for="regNote">한 줄 메모 <span class="opt">선택</span></label><textarea id="regNote" maxlength="120" placeholder="예: 12월 말까지 유효, 한국 계정 가능"></textarea><p class="hint">전화번호·이메일·코드 전체처럼 개인정보가 될 수 있는 내용은 적지 마세요. 최대 120자.</p></div>
      <div class="frm__error" id="regError" role="alert"></div>
      <div class="frm__foot"><button type="button" class="btn" data-close-modal>취소</button><button type="submit" class="btn btn--accent" id="regSubmit">검증 후 등록</button></div>
    </form>
  </div>
</dialog>
<script id="agents-data" type="application/json">{mini}</script>"""

    jsonld = {
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "WebSite", "name": "초대장 허브", "alternateName": "AI Agent Invite Hub", "url": BASE + "/", "inLanguage": "ko",
             "description": f"실제 출시된 AI 에이전트 {total}종 카탈로그와 서버 검증을 통과한 초대장 링크 게시판"},
            {"@type": "ItemList", "name": "AI 에이전트 카탈로그", "numberOfItems": total,
             "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": a["name"], "url": a["url"]} for i, a in enumerate(AGENTS)]}
        ]
    }
    html_out = shell(f"초대장 허브 — AI 에이전트 {total}종 카탈로그 · 실시간 초대장 링크 검증",
                     f"실제 출시된 AI 에이전트 {total}종을 공식 도메인과 함께 정리했습니다. 초대장 링크는 서버가 5단계(https·SSRF·단축 URL·실제 접속·공식 도메인)로 확인한 것만 게시합니다.",
                     "/", body, jsonld, active="home", is_home=True)
    open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8").write(html_out)


# ------------------------------------------------------------------ guides
def crumbs(items):
    parts = []
    for i, (href, label) in enumerate(items):
        if i:
            parts.append('<span class="sep">/</span>')
        if href:
            parts.append(f'<a href="{href}">{e(label)}</a>')
        else:
            parts.append(f'<span>{e(label)}</span>')
    return '<nav class="crumbs" aria-label="위치">' + "".join(parts) + "</nav>"


def build_guides():
    by_slug = {g["slug"]: g for g in GUIDES}
    os.makedirs(os.path.join(ROOT, "guides"), exist_ok=True)

    # index
    items = ""
    for i, g in enumerate(GUIDES):
        items += f"""<li><a href="/guides/{g['slug']}/"><span class="glist__no">{i+1:02d}</span><span><span class="glist__title">{e(g['title'])}</span><span class="glist__ex" style="display:block">{e(g['desc'])}</span></span><span class="glist__meta">{e(g['cat'])} · {g['minutes']}분</span></a></li>"""
    body = f"""<main id="main"><section class="article"><div class="wrap">
{crumbs([("/", "홈"), (None, "가이드")])}
<div class="article__head"><span class="article__cat">GUIDES · {len(GUIDES)}편</span><h1>AI 에이전트를 쓰기 전에<br>읽어 두면 좋은 글</h1><p class="article__lede">초대 링크 안전 점검, 에이전트 비교, 무료 한도 정리, 권한 체크리스트까지. 실제 카탈로그에 수록된 서비스의 공식 도메인을 예로 들어 직접 작성했습니다.</p></div>
<ol class="glist">{items}</ol>
<div class="article__foot"><p style="font-size:14px;color:var(--ink-3)">기준일 2026. 12. 21 · 모든 글은 초대장 허브가 직접 작성했습니다.</p></div>
</div></section></main>"""
    jsonld = {"@context": "https://schema.org", "@type": "CollectionPage", "name": "가이드 — 초대장 허브", "url": BASE + "/guides/", "inLanguage": "ko",
              "hasPart": [{"@type": "Article", "name": g["title"], "url": f"{BASE}/guides/{g['slug']}/"} for g in GUIDES]}
    open(os.path.join(ROOT, "guides", "index.html"), "w", encoding="utf-8").write(
        shell("가이드 — AI 에이전트 초대 링크 안전 점검·비교·정리 | 초대장 허브",
              "AI 에이전트 초대장 링크 안전 점검, 브라우저 에이전트와 코딩 에이전트 비교, 무료로 시작하는 방법, 초대제 현황, 보안 체크리스트 등 7편의 가이드.",
              "/guides/", body, jsonld, active="guides"))

    for g in GUIDES:
        d = os.path.join(ROOT, "guides", g["slug"])
        os.makedirs(d, exist_ok=True)
        toc = "".join(f'<li><a href="#{sid}">{e(label)}</a></li>' for sid, label in g["toc"])
        secs = ""
        for sid, label in g["toc"]:
            found = [s for s in g["sections"] if s[0] == sid]
            if not found:
                continue
            secs += f'\n<h2 id="{sid}">{e(label)}</h2>\n{found[0][2].strip()}\n'
        rel = ""
        for rs in g["related"]:
            rg = by_slug.get(rs)
            if rg:
                rel += f'<a href="/guides/{rg["slug"]}/"><b>{e(rg["title"])}</b><span>{e(rg["cat"])} · {rg["minutes"]}분</span></a>'
        words = re.sub(r"<[^>]+>", "", secs)
        body = f"""<main id="main"><article class="article"><div class="wrap">
{crumbs([("/", "홈"), ("/guides/", "가이드"), (None, g['cat'])])}
<header class="article__head">
  <span class="article__cat">{e(g['cat'])}</span>
  <h1>{e(g['title'])}</h1>
  <p class="article__lede">{e(g['lede'])}</p>
  <div class="article__meta"><span>기준 {e(g['date'].replace('-', '. '))}</span><span>읽는 시간 {g['minutes']}분</span><span>초대장 허브 편집부</span></div>
</header>
<nav class="toc" aria-label="목차"><span class="toc__t">이 글의 목차</span><ol>{toc}</ol></nav>
<div class="article__body">{secs}</div>
<footer class="article__foot"><h3>이어서 읽기</h3><div class="rel">{rel}</div>
<p style="margin-top:18px;font-size:13px;color:var(--ink-3)">이 글은 2026년 12월 21일 기준으로 작성했습니다. 각 서비스의 요금·정책은 바뀔 수 있으니 공식 페이지에서 다시 확인하세요.</p></footer>
</div></article></main>"""
        jsonld = {"@context": "https://schema.org", "@graph": [
            {"@type": "Article", "headline": g["title"], "description": g["desc"], "inLanguage": "ko",
             "datePublished": g["date"], "dateModified": g["date"], "author": {"@type": "Organization", "name": "초대장 허브"},
             "publisher": {"@type": "Organization", "name": "초대장 허브"}, "mainEntityOfPage": f"{BASE}/guides/{g['slug']}/"},
            {"@type": "BreadcrumbList", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "홈", "item": BASE + "/"},
                {"@type": "ListItem", "position": 2, "name": "가이드", "item": BASE + "/guides/"},
                {"@type": "ListItem", "position": 3, "name": g["title"], "item": f"{BASE}/guides/{g['slug']}/"}]}
        ]}
        open(os.path.join(d, "index.html"), "w", encoding="utf-8").write(
            shell(f"{g['title']} — 초대장 허브", g["desc"], f"/guides/{g['slug']}/", body, jsonld, active="guides"))


# ------------------------------------------------------------------ docs pages
def build_doc(p):
    slug = p["slug"]
    d = os.path.join(ROOT, slug)
    os.makedirs(d, exist_ok=True)
    body = f"""<main id="main"><section class="doc"><div class="wrap"><div class="doc__in">
{crumbs([("/", "홈"), (None, p["h1"])])}
<h1>{e(p['h1'])}</h1>
<p class="doc__lede">{e(p['lede'])}</p>
<p class="doc__date">{e(p['date'])}</p>
{p['html'].strip()}
</div></div></section></main>"""
    jsonld = {"@context": "https://schema.org", "@type": "WebPage", "name": p["title"], "description": p["desc"], "url": f"{BASE}/{slug}/", "inLanguage": "ko"}
    open(os.path.join(d, "index.html"), "w", encoding="utf-8").write(
        shell(p["title"], p["desc"], f"/{slug}/", body, jsonld, active=p["nav"]))


def build_404():
    body = f"""<main id="main" class="wrap"><div class="nf"><div>
<span class="nf__code">404 · NOT FOUND</span>
<h1>찾으시는 페이지가 없습니다.</h1>
<p>주소가 바뀌었거나 링크가 잘못됐을 수 있습니다. 에이전트 카탈로그나 가이드에서 다시 찾아보세요.</p>
<a class="btn btn--primary" href="/">홈으로 돌아가기</a>
</div></div></main>"""
    h = head("404 — 페이지를 찾을 수 없습니다 | 초대장 허브", "요청하신 페이지를 찾을 수 없습니다.", BASE + "/404")
    open(os.path.join(ROOT, "404.html"), "w", encoding="utf-8").write(
        h + "\n<body>\n" + header("", False) + "\n" + body + "\n" + footer() + "\n</body>\n</html>\n")


def build_sitemap():
    urls = [("/", "1.0"), ("/guides/", "0.9")]
    for g in GUIDES:
        urls.append((f"/guides/{g['slug']}/", "0.8"))
    for p in (ABOUT, METHODOLOGY, PRIVACY, TERMS, CONTACT):
        urls.append((f"/{p['slug']}/", "0.6"))
    items = "\n".join(f'  <url><loc>{BASE}{u}</loc><lastmod>{LAST_MOD}</lastmod><changefreq>weekly</changefreq><priority>{pr}</priority></url>' for u, pr in urls)
    xml = f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{items}\n</urlset>\n'
    open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8").write(xml)
    print("sitemap urls:", len(urls))


if __name__ == "__main__":
    build_index()
    build_guides()
    for p in (ABOUT, METHODOLOGY, PRIVACY, TERMS, CONTACT):
        build_doc(p)
    build_404()
    build_sitemap()
    print("built. agents:", len(AGENTS), "guides:", len(GUIDES), "whitelist:", len(WL))
