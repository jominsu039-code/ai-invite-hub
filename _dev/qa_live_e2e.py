# -*- coding: utf-8 -*-
"""라이브 UI 종단 테스트: 모달 등록 → 실시간 게시판 카드 → 사용 완료 → 신고 3회 자동 숨김 → DB 정리"""
import json, os, sys, time, urllib.request
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "https://ai-invite-hub-two.vercel.app"
OUT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "shots_live"))
os.makedirs(OUT, exist_ok=True)
fails = []


def expect(name, cond, detail=""):
    print(("PASS " if cond else "FAIL ") + name + (" — " + str(detail)[:200] if detail else ""))
    if not cond:
        fails.append(name)


def db_req(path, method="GET"):
    d = json.load(open("/workspace/.secrets/supabase_apps_in_toss.json"))
    r = urllib.request.Request(d["url"].rstrip("/") + "/rest/v1/" + path, method=method,
                               headers={"apikey": d["secret_key"], "Authorization": "Bearer " + d["secret_key"], "Content-Type": "application/json"})
    x = urllib.request.urlopen(r, timeout=20)
    return x.status, x.read().decode()


created_ids = []
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True)
    ctx = b.new_context(viewport={"width": 1280, "height": 720}, locale="ko-KR")
    page = ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    page.goto(BASE + "/", wait_until="networkidle", timeout=60000)

    # 1) 모달 등록 (example.org)
    page.locator(".hdr .btn--primary").click()
    page.locator("#regUrl").fill("https://example.org")
    page.locator("#regScope").select_option("public")
    page.locator("#regRemaining").fill("2")
    page.locator("#regNote").fill("E2E 임시 확인용 — 실제 초대장 아님")
    page.locator("#regSubmit").click()
    page.wait_for_function("() => !!document.querySelector('#boardList .icard')", timeout=45000)
    page.wait_for_timeout(700)
    card = page.locator("#boardList .icard").first
    expect("게시판 카드 표시", card.is_visible())
    expect("카드에 신규 도메인 배지", "신규 도메인" in card.inner_text(), card.inner_text()[:80])
    expect("남은 초대 2장 표기", "남은 초대 2장" in card.inner_text())
    expect("빈 상태 숨김", not page.locator("#boardEmpty").is_visible())
    expect("히어로 지표 초대장 수 1", page.locator("#statInvites").inner_text() == "1", page.locator("#statInvites").inner_text())
    page.locator("#board").scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    page.screenshot(path=os.path.join(OUT, "31_live_board_created_e2e.png"))
    ids = db_req("ai_invites?url_normalized=eq.https%3A%2F%2Fexample.org&select=id")
    row_id = json.loads(ids[1])[0]["id"]; created_ids.append(row_id)

    # 2) 사용 완료 2회 → 남은 수 0 → 카드 내려감
    card.locator("button", has_text="사용 완료").click()
    page.wait_for_function("() => { const c=document.querySelector('#boardList .icard'); return c && c.innerText.includes('남은 초대 1장'); }", timeout=15000)
    page.wait_for_timeout(300)
    txt = page.locator("#boardList .icard").first.inner_text()
    expect("사용 완료 후 남은 초대 1장", "남은 초대 1장" in txt and "사용 1회" in txt, txt[:120])
    page.locator("#boardList .icard").first.locator("button", has_text="사용 완료").click()
    page.wait_for_function("() => document.querySelector('#boardEmpty') && !document.querySelector('#boardEmpty').hidden", timeout=15000)
    page.wait_for_timeout(500)
    expect("남은 수 0 → 게시판에서 내려감", page.locator("#boardEmpty").is_visible() and page.locator("#statInvites").inner_text() == "0")
    page.screenshot(path=os.path.join(OUT, "32_live_board_exhausted_e2e.png"))

    # 3) 신고 3회 (example.com) — API 로 카드 하나 만든 뒤 UI 버튼으로 신고
    req = urllib.request.Request(BASE + "/api/invites/", data=json.dumps({"url": "https://example.com", "note": "E2E 신고 확인용"}).encode(),
                                 headers={"Content-Type": "application/json"}, method="POST")
    r = urllib.request.urlopen(req, timeout=60)
    j = json.loads(r.read())
    expect("API 로 두 번째 카드 생성", j.get("ok") is True and j.get("invite", {}).get("id"), str(j)[:120])
    created_ids.append(j["invite"]["id"])
    page.locator("#boardRefresh").click()
    page.wait_for_function("() => document.querySelectorAll('#boardList .icard').length === 1", timeout=15000)
    page.wait_for_timeout(300)
    for i in range(3):
        btn = page.locator("#boardList .icard button", has_text="신고").first
        btn.click()  # 1차: 확인 문구
        page.wait_for_timeout(150)
        btn = page.locator("#boardList .icard button", has_text="한 번 더 누르면 신고").first
        btn.click()  # 2차: 접수
        page.wait_for_timeout(1600)
    page.wait_for_function("() => document.querySelector('#boardEmpty') && !document.querySelector('#boardEmpty').hidden", timeout=15000)
    expect("신고 3회 누적 → 자동 숨김", page.locator("#boardEmpty").is_visible())
    expect("콘솔/페이지 에러 0", len(errs) == 0, errs[:3])
    page.screenshot(path=os.path.join(OUT, "33_live_board_report_hidden_e2e.png"))
    ctx.close(); b.close()

# 4) DB 정리
for cid in created_ids:
    st, _ = db_req("ai_invites?id=eq." + cid, "DELETE")
print("cleanup", created_ids)
left = json.loads(db_req("ai_invites?select=id")[1])
print("remaining rows:", left)
expect("DB 정리 후 0건", len(left) == 0, len(left))
print("FAILS:", fails)
json.dump({"fails": fails, "ids": created_ids}, open(os.path.join(OUT, "e2e_live.json"), "w"), ensure_ascii=False)
sys.exit(1 if fails else 0)
