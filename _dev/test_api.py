# -*- coding: utf-8 -*-
"""로컬 서버(local_server.js) 대상 API 통합 테스트"""
import json, sys, time, urllib.request, urllib.error

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173"
results = []


def call(path, method="GET", body=None, timeout=40):
    if path.startswith("/api/") and not path.endswith("/") and "?" not in path:
        path = path + "/"
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method,
                                 headers={"Content-Type": "application/json", "Accept": "application/json"})
    try:
        r = urllib.request.urlopen(req, timeout=timeout)
        return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode())
        except Exception:
            return e.code, {}


def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(("PASS " if cond else "FAIL ") + name + (" — " + str(detail)[:240] if detail else ""))


# 1) 정상 공식 에이전트 URL
for u, expect_domain in [("https://manus.im", "manus.im"), ("https://clickapp.io", "clickapp.io")]:
    st, j = call("/api/verify", "POST", {"url": u})
    check(f"official {u}", st == 200 and j.get("ok") is True and j.get("official") is True and j.get("verdict") == "official" and j.get("finalDomain") == expect_domain,
          f"st={st} ok={j.get('ok')} official={j.get('official')} finalDomain={j.get('finalDomain')} status={j.get('status')} title={j.get('title')!r}")

# 2) http:// 차단
st, j = call("/api/verify", "POST", {"url": "http://manus.im"})
check("http blocked", st == 200 and j.get("ok") is False and j.get("reason") == "bad_protocol", f"{j.get('reason')} · {j.get('message')}")

# 3) bit.ly 단축 URL 차단
for u in ["https://bit.ly/abc123", "https://tinyurl.com/xyz", "https://linktr.ee/someone"]:
    st, j = call("/api/verify", "POST", {"url": u})
    check(f"shortener {u}", st == 200 and j.get("ok") is False and j.get("reason") == "shortener", f"{j.get('reason')} · {j.get('message')}")

# 4) SSRF: 127.0.0.1 / 169.254.169.254 (IP 리터럴은 ip_literal 로 차단)
for u in ["http://127.0.0.1", "http://169.254.169.254/latest/meta-data/", "https://127.0.0.1/", "https://169.254.169.254/", "https://[::1]/"]:
    st, j = call("/api/verify", "POST", {"url": u})
    check(f"ssrf {u}", st == 200 and j.get("ok") is False and j.get("reason") in ("ssrf", "ip_literal", "bad_protocol", "invalid_url"),
          f"{j.get('reason')} · {j.get('message')}")

# 4b) 공인 도메인이 사설 IP로 해석되는 경우 (nip.io / localtest.me 스타일) — ssrf
st, j = call("/api/verify", "POST", {"url": "https://127.0.0.1.nip.io/"})
check("ssrf via dns (127.0.0.1.nip.io)", st == 200 and j.get("ok") is False and j.get("reason") in ("ssrf", "dns_error"), f"{j.get('reason')} · {j.get('message')}")

# 5) 존재하지 않는 도메인
st, j = call("/api/verify", "POST", {"url": "https://this-domain-does-not-exist-xyz123.ai"})
check("nonexistent domain", st == 200 and j.get("ok") is False and j.get("reason") == "dns_error", f"{j.get('reason')} · {j.get('message')}")

# 6) 신규 도메인(공식 아님) — 200 이면 ok true, official false
st, j = call("/api/verify", "POST", {"url": "https://example.com"})
check("new domain example.com", st == 200 and j.get("ok") is True and j.get("official") is False and j.get("verdict") == "new_domain",
      f"ok={j.get('ok')} official={j.get('official')} status={j.get('status')} title={j.get('title')!r}")

# 7) 403 Cloudflare 공식 도메인 (lovable.dev)
st, j = call("/api/verify", "POST", {"url": "https://lovable.dev"})
check("official 403 bot-blocked passes via whitelist", st == 200 and j.get("ok") is True and j.get("official") is True and j.get("status") == 403,
      f"ok={j.get('ok')} status={j.get('status')} msg={j.get('message')}")

# 8) 잘못된 입력
st, j = call("/api/verify", "POST", {"url": ""})
check("empty url 400", st == 400 and j.get("ok") is False, f"st={st} {j.get('reason')}")
st, j = call("/api/verify", "POST", {"url": "javascript:alert(1)"})
check("javascript: blocked", st == 200 and j.get("ok") is False and j.get("reason") == "bad_protocol", f"{j.get('reason')}")
st, j = call("/api/verify", "POST", {"url": "https://manus.im:8443/"})
check("non-443 port blocked", st == 200 and j.get("ok") is False and j.get("reason") == "port", f"{j.get('reason')}")
st, j = call("/api/verify", "POST", {"url": "https://user:pass@manus.im/"})
check("credentials blocked", st == 200 and j.get("ok") is False and j.get("reason") == "credentials", f"{j.get('reason')}")
st, j = call("/api/verify", "POST", {"url": "https://manus.im/a b"})
check("space blocked", st == 200 and j.get("ok") is False and j.get("reason") == "invalid_url", f"{j.get('reason')}")
st, j = call("/api/verify", "GET")
check("GET verify 405", st == 405, f"st={st}")

# 9) 초대장 게시판 — 실 DB 연동 (초기 0건)
st, j = call("/api/invites", "GET")
check("GET /api/invites 0 rows", st == 200 and j.get("ok") is True and j.get("count") == 0 and j.get("invites") == [], f"st={st} {str(j)[:200]}")

# 10) 등록 거부: 단축 URL POST → 422
st, j = call("/api/invites", "POST", {"url": "https://bit.ly/abc123", "note": "x"})
check("POST /api/invites rejects shortener", st == 422 and j.get("ok") is False, f"st={st} {j.get('error')}")

# 11) 등록 성공 → 201 → GET 반영 → 사용 완료 → 신고 3회 자동 숨김 → 정리(DB row 삭제는 별도 스크립트)
TEST_URL = "https://manus.im"
st, j = call("/api/invites", "POST", {"url": TEST_URL, "note": "통합 테스트용 임시 등록", "shareScope": "public", "remaining": 0})
check("POST rejects remaining 0", st == 400, f"st={st} {j.get('error')}")
st, j = call("/api/invites", "POST", {"url": TEST_URL, "note": "통합 테스트용 임시 등록", "shareScope": "public", "remaining": 2})
created = j.get("invite") or {}
check("POST /api/invites creates (manus.im)", st == 201 and j.get("ok") is True and created.get("official") is True and created.get("final_domain") == "manus.im" and created.get("remaining") == 2,
      f"st={st} id={created.get('id')} official={created.get('official')} domain={created.get('final_domain')} title={created.get('page_title')!r} err={j.get('error')}")
ID = created.get("id")

# 중복 등록 → 409 (추적 파라미터를 붙여도 정규화 기준으로 중복)
st, j = call("/api/invites", "POST", {"url": "https://manus.im/?utm_source=test", "note": "dup"})
check("duplicate normalized url 409", st == 409 and j.get("ok") is False, f"st={st} {j.get('error')}")

st, j = call("/api/invites", "GET")
check("GET /api/invites shows 1 row", st == 200 and j.get("count") == 1 and j.get("invites")[0]["id"] == ID, f"st={st} count={j.get('count')}")

if ID:
    # XSS 문자열이 그대로 저장되지 않는지 — note 에 태그를 넣어 재등록은 못하니 note 는 이미 cleanText 로 처리됨(테스트는 별도 row 로)
    st, j = call(f"/api/invites/{ID}/action", "POST", {"action": "used"})
    check("action used → remaining 1", st == 200 and j.get("ok") and j.get("invite", {}).get("remaining") == 1 and j.get("invite", {}).get("used_count") == 1, f"st={st} {str(j)[:200]}")
    st, j = call(f"/api/invites/{ID}/action", "POST", {"action": "used"})
    check("action used → exhausted (remaining 0)", st == 200 and j.get("ok") and j.get("exhausted") is True, f"st={st} exhausted={j.get('exhausted')}")
    st, j = call("/api/invites", "GET")
    check("exhausted row hidden from board", st == 200 and j.get("count") == 0, f"count={j.get('count')}")
    st, j = call(f"/api/invites/{ID}/action", "POST", {"action": "used"})
    check("action on exhausted → 409", st == 409, f"st={st}")
    st, j = call(f"/api/invites/{ID}/action", "POST", {"action": "bogus"})
    check("invalid action → 400", st == 400, f"st={st}")
    st, j = call("/api/invites/not-a-uuid/action", "POST", {"action": "report"})
    check("invalid id → 400", st == 400, f"st={st}")

# 12) 신고 3회 → 숨김. 별도 공개 도메인 example.com 으로 등록해 확인 후 정리
st, j = call("/api/invites", "POST", {"url": "https://example.com", "note": "<script>alert(1)</script> test", "shareScope": "once"})
c2 = j.get("invite") or {}
check("POST example.com (new domain) creates", st == 201 and c2.get("official") is False and c2.get("note") == "script alert(1) /script test" or (st == 201 and "<" not in (c2.get("note") or "")),
      f"st={st} note={c2.get('note')!r}")
ID2 = c2.get("id")
if ID2:
    r1 = call(f"/api/invites/{ID2}/action", "POST", {"action": "report"})[1]
    r2 = call(f"/api/invites/{ID2}/action", "POST", {"action": "report"})[1]
    r3 = call(f"/api/invites/{ID2}/action", "POST", {"action": "report"})[1]
    check("report 3x → hidden", r1.get("reportCount") == 1 and r2.get("reportCount") == 2 and r3.get("hidden") is True, f"counts={r1.get('reportCount')},{r2.get('reportCount')},{r3.get('reportCount')} hidden={r3.get('hidden')}")
    st, j = call("/api/invites", "GET")
    check("reported row hidden from board", st == 200 and j.get("count") == 0, f"count={j.get('count')}")

print("\n=== SUMMARY ===")
fails = [r for r in results if not r[1]]
print(f"{len(results) - len(fails)}/{len(results)} passed")
for n, _, d in fails:
    print("FAILED:", n, d)
print("TEST_IDS", ID, ID2)
json.dump({"ids": [ID, ID2], "passed": len(results) - len(fails), "total": len(results)}, open("/tmp/aih_test_ids.json", "w"))
sys.exit(1 if fails else 0)
