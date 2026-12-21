# -*- coding: utf-8 -*-
"""v2.0 3D·글래스·벤토 리디자인 Playwright 실브라우저 QA + 스크린샷
사용: python3 _dev/qa_v2.py [BASE_URL] [OUT_DIR_NAME]
기본: http://127.0.0.1:4173 → shots_v2
"""
import json, os, sys
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173"
OUTNAME = sys.argv[2] if len(sys.argv) > 2 else "shots_v2"
OUT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", OUTNAME))
os.makedirs(OUT, exist_ok=True)
summary = {"base": BASE, "pages": {}, "console_errors": [], "page_errors": [], "failed_requests": [], "overflows": [], "shots": [], "checks": {}}


def attach(page, tag):
    page.on("console", lambda m: summary["console_errors"].append({"tag": tag, "type": m.type, "text": m.text[:300]}) if m.type == "error" else None)
    page.on("pageerror", lambda e: summary["page_errors"].append({"tag": tag, "text": str(e)[:300]}))
    page.on("requestfailed", lambda r: summary["failed_requests"].append({"tag": tag, "url": r.url[:200], "err": str(r.failure)[:160]}))


def overflow(page, tag):
    r = page.evaluate("() => ({sw: document.documentElement.scrollWidth, iw: window.innerWidth, bw: document.body.scrollWidth})")
    if r["sw"] > r["iw"] + 1 or r["bw"] > r["iw"] + 1:
        summary["overflows"].append({"tag": tag, **r})
    return r


def shot(page, name, full=False):
    p = os.path.join(OUT, name)
    page.screenshot(path=p, full_page=full)
    summary["shots"].append(p)
    return p


def scroll_to(page, sel, gap=64, extra=0):
    page.evaluate("([s, g, e]) => { const el = document.querySelector(s); if (!el) return; const y = el.getBoundingClientRect().top + window.scrollY - g + e; window.scrollTo({top: Math.max(0, y), behavior: 'instant'}); }", [sel, gap, extra])
    page.wait_for_timeout(700)


with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, args=["--force-color-profile=srgb"])

    # ================= desktop 1280x720 =================
    ctx = browser.new_context(viewport={"width": 1280, "height": 720}, device_scale_factor=1, locale="ko-KR", color_scheme="dark")
    page = ctx.new_page()
    attach(page, "desktop")
    page.goto(BASE + "/", wait_until="networkidle", timeout=60000)
    page.wait_for_timeout(1300)
    summary["pages"]["home_desktop"] = overflow(page, "home_desktop")
    summary["checks"]["default_theme"] = page.evaluate("document.documentElement.getAttribute('data-theme')")
    summary["checks"]["canvas"] = page.evaluate("(() => { const c = document.getElementById('auroraCanvas'); return c ? {w: c.width, h: c.height} : null; })()")
    summary["checks"]["orbit_cards"] = page.locator(".ocard").count()
    summary["checks"]["catalog_total"] = page.locator(".acard").count()
    summary["checks"]["db_status"] = page.locator("#dbStatus").inner_text()
    summary["checks"]["stat_invites"] = page.locator("#statInvites").inner_text()
    shot(page, "v2_01_desktop_hero.png")
    shot(page, "v2_01b_desktop_full.png", full=True)
    # 3D 보드 마우스 틸트 반응
    t0 = page.evaluate("document.getElementById('stageTilt').style.transform")
    page.mouse.move(1120, 240)
    page.wait_for_timeout(500)
    t1 = page.evaluate("document.getElementById('stageTilt').style.transform")
    summary["checks"]["tilt_reacts"] = (t0 != t1)
    page.mouse.move(20, 700)
    page.wait_for_timeout(400)

    # bento
    scroll_to(page, "#overview", 90)
    shot(page, "v2_02_desktop_bento.png")

    # catalog
    scroll_to(page, "#agents", 64, 72)
    shot(page, "v2_03_desktop_catalog.png")
    summary["checks"]["ocard_names"] = page.evaluate("Array.from(document.querySelectorAll('.ocard__txt b')).map(b => ({t: b.textContent, clipped: b.scrollWidth > b.clientWidth + 1}))")
    pill0 = page.evaluate("(() => { const p = document.querySelector('.tabs__pill'); return p ? p.style.transform + ' | ' + p.style.width : null; })()")
    page.locator('.tab[data-cat="coding"]').click()
    page.wait_for_timeout(500)
    pill1 = page.evaluate("(() => { const p = document.querySelector('.tabs__pill'); return p ? p.style.transform + ' | ' + p.style.width : null; })()")
    summary["checks"]["coding_visible"] = page.locator(".acard:visible").count()
    summary["checks"]["pill_moved"] = pill0 != pill1
    page.locator("#catalogSearch").fill("pickle")
    page.wait_for_timeout(300)
    summary["checks"]["search_pickle_visible"] = page.locator(".acard:visible").count()
    page.locator("#catalogSearch").fill("zzzz-no-result")
    page.wait_for_timeout(250)
    summary["checks"]["empty_filter_open"] = page.locator("#emptyFilter").is_visible()
    page.locator("#catalogSearch").fill("")
    page.locator('.tab[data-cat="all"]').click()
    page.wait_for_timeout(300)
    # hover spotlight/tilt on first card
    first = page.locator(".acard").first
    box = first.bounding_box()
    if box:
        page.mouse.move(box["x"] + box["width"] * 0.3, box["y"] + box["height"] * 0.3)
        page.wait_for_timeout(300)
        summary["checks"]["spotlight_hover"] = page.evaluate("(() => { const c = document.querySelector('.acard'); return c ? {hover: c.classList.contains('is-hover'), mx: c.style.getPropertyValue('--mx'), rx: c.style.getPropertyValue('--rx')} : null; })()")
        shot(page, "v2_03b_desktop_catalog_hover.png")
        page.mouse.move(10, 10)
    # list view toggle
    page.locator('[data-view-btn="list"]').click()
    page.wait_for_timeout(350)
    shot(page, "v2_03c_desktop_catalog_list.png")
    overflow(page, "home_desktop_list")
    page.locator('[data-view-btn="grid"]').click()
    page.wait_for_timeout(250)

    # verify (official ok)
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(500)
    page.locator('[data-example="https://manus.im"]').click()
    page.wait_for_selector("#verdict.is-open", timeout=45000)
    page.wait_for_timeout(900)
    summary["checks"]["verdict_ok"] = page.evaluate("""() => ({
      kind: document.querySelector('#verdict').getAttribute('data-kind'),
      badge: document.querySelector('#verdictBadge').textContent,
      msg: document.querySelector('#verdictMsg').textContent,
      code: document.querySelector('#verdictCode').textContent,
      final: document.querySelector('#vFinalDomain').textContent,
      status: document.querySelector('#vStatus').textContent,
      official: document.querySelector('#vOfficial').textContent,
      registerVisible: !document.querySelector('#verdictRegister').hidden,
      steps: Array.from(document.querySelectorAll('.step')).map(s => [s.getAttribute('data-step'), s.getAttribute('data-state'), s.querySelector('.step__detail').textContent])
    })""")
    overflow(page, "home_desktop_verify")
    shot(page, "v2_04_desktop_verify_ok.png")

    # verify (shortener blocked)
    page.locator('[data-example*="bit.ly"]').click()
    page.wait_for_function("() => document.querySelector('#verdictBadge').textContent.includes('등록할 수 없는')", timeout=20000)
    page.wait_for_timeout(800)
    summary["checks"]["verdict_blocked"] = page.evaluate("""() => ({
      kind: document.querySelector('#verdict').getAttribute('data-kind'),
      badge: document.querySelector('#verdictBadge').textContent,
      registerVisible: !document.querySelector('#verdictRegister').hidden,
      steps: Array.from(document.querySelectorAll('.step')).map(s => [s.getAttribute('data-step'), s.getAttribute('data-state')])
    })""")
    shot(page, "v2_04b_desktop_verify_blocked.png")

    # register modal
    page.evaluate("window.scrollTo(0, 0)")
    page.locator(".hdr .btn--primary").click()
    page.wait_for_timeout(450)
    page.locator("#regUrl").fill("https://manus.im")
    page.locator("#regAgent").select_option("manus")
    page.wait_for_timeout(200)
    shot(page, "v2_09_desktop_modal.png")
    overflow(page, "desktop_modal")
    page.locator("[data-close-modal]").first.click()
    page.wait_for_timeout(300)

    # board
    scroll_to(page, "#board", 64, 72)
    shot(page, "v2_10_desktop_board.png")

    # guides teaser
    scroll_to(page, "#guides", 64, 72)
    shot(page, "v2_11_desktop_guides_teaser.png")

    # light mode hero + bento + catalog
    page.evaluate("window.scrollTo(0, 0)")
    page.locator("[data-theme-toggle]").first.click()
    page.wait_for_timeout(500)
    summary["checks"]["theme_after_toggle"] = page.evaluate("document.documentElement.getAttribute('data-theme')")
    page.reload(wait_until="networkidle")
    page.wait_for_timeout(1300)
    summary["checks"]["theme_persisted"] = page.evaluate("document.documentElement.getAttribute('data-theme')")
    overflow(page, "home_desktop_light")
    shot(page, "v2_05_desktop_light.png")
    scroll_to(page, "#overview", 90)
    shot(page, "v2_05b_desktop_light_bento.png")
    scroll_to(page, "#agents", 64, 72)
    shot(page, "v2_05c_desktop_light_catalog.png")
    page.evaluate("window.scrollTo(0, 0)")
    page.locator("[data-theme-toggle]").first.click()
    page.wait_for_timeout(300)

    # guide index + article + docs
    page.goto(BASE + "/guides/", wait_until="networkidle")
    page.wait_for_timeout(500)
    overflow(page, "guides_index_desktop")
    shot(page, "v2_12_desktop_guides_index.png")
    page.goto(BASE + "/guides/verify-invite-link-safely/", wait_until="networkidle")
    page.wait_for_timeout(600)
    overflow(page, "guide_article_desktop")
    shot(page, "v2_08_guide.png")
    page.goto(BASE + "/methodology/", wait_until="networkidle")
    page.wait_for_timeout(500)
    overflow(page, "methodology_desktop")
    shot(page, "v2_13_desktop_methodology.png")
    page.goto(BASE + "/about/", wait_until="networkidle")
    page.wait_for_timeout(400)
    overflow(page, "about_desktop")
    shot(page, "v2_14_desktop_about.png")
    for slug in ("privacy", "terms", "contact"):
        page.goto(BASE + "/" + slug + "/", wait_until="networkidle")
        page.wait_for_timeout(300)
        overflow(page, slug + "_desktop")
        summary["checks"]["h1_" + slug] = page.locator("h1").count()
    ctx.close()

    # ================= mobile 390x844 =================
    mctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ko-KR", color_scheme="dark")
    mp = mctx.new_page()
    attach(mp, "mobile")
    mp.goto(BASE + "/", wait_until="networkidle", timeout=60000)
    mp.wait_for_timeout(1300)
    overflow(mp, "home_mobile")
    shot(mp, "v2_06_mobile_hero.png")
    scroll_to(mp, "#overview", 40)
    shot(mp, "v2_06b_mobile_bento.png")
    scroll_to(mp, "#agents", 64, 72)
    shot(mp, "v2_07_mobile_catalog.png")
    mp.evaluate("window.scrollTo(0, 0)")
    mp.wait_for_timeout(400)
    mp.locator('[data-example="https://manus.im"]').click()
    mp.wait_for_selector("#verdict.is-open", timeout=45000)
    mp.wait_for_timeout(900)
    overflow(mp, "home_mobile_verify")
    summary["checks"]["mobile_verdict"] = mp.evaluate("() => ({badge: document.querySelector('#verdictBadge').textContent, kind: document.querySelector('#verdict').getAttribute('data-kind')})")
    shot(mp, "v2_15_mobile_verify.png")
    mp.evaluate("(() => { const el = document.getElementById('board'); window.scrollTo({top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: 'instant'}); })()")
    mp.wait_for_timeout(700)
    shot(mp, "v2_16_mobile_board.png")
    mp.goto(BASE + "/guides/", wait_until="networkidle")
    mp.wait_for_timeout(400)
    overflow(mp, "guides_mobile")
    shot(mp, "v2_17_mobile_guides.png")
    mp.goto(BASE + "/guides/verify-invite-link-safely/", wait_until="networkidle")
    mp.wait_for_timeout(400)
    overflow(mp, "guide_mobile")
    shot(mp, "v2_18_mobile_guide.png")
    mctx.close()
    browser.close()

print(json.dumps(summary["checks"], ensure_ascii=False, indent=1))
print("OVERFLOWS:", summary["overflows"])
print("CONSOLE ERRORS:", len(summary["console_errors"]), "PAGE ERRORS:", len(summary["page_errors"]), "FAILED REQ:", len(summary["failed_requests"]))
if summary["console_errors"]:
    print(json.dumps(summary["console_errors"][:5], ensure_ascii=False))
if summary["page_errors"]:
    print(json.dumps(summary["page_errors"][:5], ensure_ascii=False))
if summary["failed_requests"]:
    print(json.dumps(summary["failed_requests"][:5], ensure_ascii=False))
json.dump(summary, open(os.path.join(OUT, "summary_v2.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("SHOTS:", len(summary["shots"]), "->", OUT)
