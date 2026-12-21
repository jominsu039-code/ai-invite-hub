# -*- coding: utf-8 -*-
"""로컬 서버 대상 Playwright 실브라우저 QA + 스크린샷 (데스크톱 1280x720 / 모바일 390x844)"""
import json, os, sys, time
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "shots_local")
os.makedirs(OUT, exist_ok=True)
summary = {"base": BASE, "pages": {}, "console_errors": [], "page_errors": [], "failed_requests": [], "overflows": [], "shots": []}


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


with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True)

    # ---------------- desktop ----------------
    ctx = browser.new_context(viewport={"width": 1280, "height": 720}, device_scale_factor=1, locale="ko-KR")
    page = ctx.new_page()
    attach(page, "desktop")
    page.goto(BASE + "/", wait_until="networkidle", timeout=60000)
    page.wait_for_timeout(700)
    summary["pages"]["home_desktop"] = overflow(page, "home_desktop")
    summary["catalog_total"] = page.locator(".acard").count()
    summary["catalog_visible_initial"] = page.locator(".acard:visible").count()
    shot(page, "01_desktop_home_hero.png")
    shot(page, "02_desktop_home_full.png", full=True)

    # 카탈로그 섹션
    page.locator("#agents").scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    shot(page, "03_desktop_catalog.png")
    # 카테고리 필터: 코딩
    page.locator('.tab[data-cat="coding"]').click()
    page.wait_for_timeout(250)
    summary["coding_visible"] = page.locator(".acard:visible").count()
    # 검색
    page.locator("#catalogSearch").fill("pickle")
    page.wait_for_timeout(250)
    summary["search_pickle_visible"] = page.locator(".acard:visible").count()
    page.locator("#catalogSearch").fill("zzzz-no-result")
    page.wait_for_timeout(200)
    summary["empty_filter_open"] = page.locator("#emptyFilter").is_visible()
    page.locator("#catalogSearch").fill("")
    page.locator('.tab[data-cat="all"]').click()
    page.wait_for_timeout(200)
    # 리스트 보기
    page.locator('[data-view-btn="list"]').click()
    page.wait_for_timeout(300)
    shot(page, "04_desktop_catalog_list.png")
    overflow(page, "home_desktop_list")
    page.locator('[data-view-btn="grid"]').click()

    # 검증 UI: 공식 도메인 성공
    page.locator("#verify").scroll_into_view_if_needed()
    page.evaluate("window.scrollTo(0,0)")
    page.wait_for_timeout(300)
    page.locator('[data-example="https://manus.im"]').click()
    page.wait_for_selector("#verdict.is-open", timeout=45000)
    page.wait_for_timeout(500)
    summary["verdict_ok"] = page.evaluate("""() => ({
      kind: document.querySelector('#verdict').getAttribute('data-kind'),
      badge: document.querySelector('#verdictBadge').textContent,
      msg: document.querySelector('#verdictMsg').textContent,
      code: document.querySelector('#verdictCode').textContent,
      final: document.querySelector('#vFinalDomain').textContent,
      status: document.querySelector('#vStatus').textContent,
      title: document.querySelector('#vTitle').textContent,
      official: document.querySelector('#vOfficial').textContent,
      registerVisible: !document.querySelector('#verdictRegister').hidden,
      steps: Array.from(document.querySelectorAll('.step')).map(s => [s.getAttribute('data-step'), s.getAttribute('data-state'), s.querySelector('.step__detail').textContent])
    })""")
    shot(page, "05_desktop_verify_result.png")

    # 검증 UI: 단축 URL 차단
    page.locator('[data-example*="bit.ly"]').click()
    page.wait_for_timeout(1200)
    page.wait_for_function("() => document.querySelector('#verdictBadge').textContent.includes('등록할 수 없는')", timeout=20000)
    page.wait_for_timeout(400)
    summary["verdict_blocked"] = page.evaluate("""() => ({
      kind: document.querySelector('#verdict').getAttribute('data-kind'),
      badge: document.querySelector('#verdictBadge').textContent,
      msg: document.querySelector('#verdictMsg').textContent,
      registerVisible: !document.querySelector('#verdictRegister').hidden,
      steps: Array.from(document.querySelectorAll('.step')).map(s => [s.getAttribute('data-step'), s.getAttribute('data-state')])
    })""")
    shot(page, "06_desktop_verify_blocked.png")

    # 등록 모달
    page.locator(".hdr .btn--primary").click()
    page.wait_for_timeout(400)
    page.locator("#regUrl").fill("https://manus.im")
    page.locator("#regAgent").select_option("manus")
    page.locator("#regNote").fill("화면 확인용 입력 예시")
    page.wait_for_timeout(200)
    shot(page, "07_desktop_register_modal.png")
    page.locator("[data-close-modal]").first.click()
    page.wait_for_timeout(300)

    # 게시판 빈 상태
    page.locator("#board").scroll_into_view_if_needed()
    page.wait_for_timeout(500)
    summary["board_empty_visible"] = page.locator("#boardEmpty").is_visible()
    summary["board_meta"] = page.locator("#boardMeta").text_content()
    shot(page, "08_desktop_board_empty.png")

    # guides section
    page.locator("#guides").scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    shot(page, "09_desktop_guides_teaser.png")

    # 다크 모드 히어로
    page.evaluate("window.scrollTo(0,0)")
    page.locator("[data-theme-toggle]").first.click()
    page.wait_for_timeout(500)
    summary["theme_after_toggle"] = page.evaluate("document.documentElement.getAttribute('data-theme')")
    shot(page, "10_desktop_dark_hero.png")
    page.locator("#agents").scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    shot(page, "11_desktop_dark_catalog.png")
    page.locator("[data-theme-toggle]").first.click()
    page.wait_for_timeout(200)

    # 가이드
    page.goto(BASE + "/guides/", wait_until="networkidle")
    page.wait_for_timeout(500)
    overflow(page, "guides_index_desktop")
    shot(page, "12_desktop_guides_index.png")
    page.goto(BASE + "/guides/verify-invite-link-safely/", wait_until="networkidle")
    page.wait_for_timeout(500)
    overflow(page, "guide_article_desktop")
    shot(page, "13_desktop_guide_article.png")
    shot(page, "14_desktop_guide_article_full.png", full=True)
    page.goto(BASE + "/methodology/", wait_until="networkidle")
    page.wait_for_timeout(500)
    overflow(page, "methodology_desktop")
    shot(page, "15_desktop_methodology.png")
    shot(page, "16_desktop_methodology_full.png", full=True)
    page.goto(BASE + "/about/", wait_until="networkidle")
    page.wait_for_timeout(400)
    overflow(page, "about_desktop")
    shot(page, "17_desktop_about.png")
    page.goto(BASE + "/contact/", wait_until="networkidle")
    page.wait_for_timeout(300)
    overflow(page, "contact_desktop")
    shot(page, "18_desktop_contact.png")
    ctx.close()

    # ---------------- mobile ----------------
    mctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ko-KR")
    mp = mctx.new_page()
    attach(mp, "mobile")
    mp.goto(BASE + "/", wait_until="networkidle", timeout=60000)
    mp.wait_for_timeout(700)
    overflow(mp, "home_mobile")
    shot(mp, "20_mobile_home_hero.png")
    shot(mp, "21_mobile_home_full.png", full=True)
    # mobile verify
    mp.locator('[data-example="https://clickapp.io"]').click()
    mp.wait_for_selector("#verdict.is-open", timeout=45000)
    mp.wait_for_timeout(400)
    summary["mobile_verdict"] = mp.evaluate("() => ({badge: document.querySelector('#verdictBadge').textContent, kind: document.querySelector('#verdict').getAttribute('data-kind')})")
    overflow(mp, "home_mobile_verify")
    shot(mp, "22_mobile_verify_result.png")
    mp.locator("#agents").scroll_into_view_if_needed()
    mp.wait_for_timeout(400)
    shot(mp, "23_mobile_catalog.png")
    mp.locator("#board").scroll_into_view_if_needed()
    mp.wait_for_timeout(500)
    shot(mp, "24_mobile_board_empty.png")
    # 모바일 모달
    mp.locator(".hdr .btn--primary").click()
    mp.wait_for_timeout(400)
    overflow(mp, "mobile_modal")
    shot(mp, "25_mobile_register_modal.png")
    mp.locator("[data-close-modal]").first.click()
    mp.wait_for_timeout(300)
    # 모바일 가이드
    mp.goto(BASE + "/guides/", wait_until="networkidle")
    mp.wait_for_timeout(400)
    overflow(mp, "guides_mobile")
    shot(mp, "26_mobile_guides_index.png")
    mp.goto(BASE + "/guides/korea-ai-agents-map/", wait_until="networkidle")
    mp.wait_for_timeout(400)
    overflow(mp, "guide_mobile")
    shot(mp, "27_mobile_guide_article.png")
    shot(mp, "28_mobile_guide_article_full.png", full=True)
    mp.goto(BASE + "/methodology/", wait_until="networkidle")
    mp.wait_for_timeout(400)
    overflow(mp, "methodology_mobile")
    shot(mp, "29_mobile_methodology.png")
    mp.goto(BASE + "/privacy/", wait_until="networkidle")
    overflow(mp, "privacy_mobile")
    shot(mp, "30_mobile_privacy.png")
    mctx.close()
    browser.close()

print(json.dumps(summary, ensure_ascii=False, indent=1)[:12000])
json.dump(summary, open(os.path.join(OUT, "summary_local.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("\nCONSOLE ERRORS:", len(summary["console_errors"]), "PAGE ERRORS:", len(summary["page_errors"]), "FAILED REQ:", len(summary["failed_requests"]), "OVERFLOWS:", len(summary["overflows"]))
