# -*- coding: utf-8 -*-
"""라이브 사이트 전수 검사: HTTP 200(일반/Googlebot/Mediapartners-Google), canonical·og:url, ads.txt, sitemap, 내부 링크, noindex"""
import json, re, sys, urllib.request, urllib.error, html, os

BASE = sys.argv[1] if len(sys.argv) > 1 else "https://ai-invite-hub-two.vercel.app"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "shots_live")
os.makedirs(OUT, exist_ok=True)
UAS = {
    "chrome": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    "googlebot": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "mediapartners": "Mediapartners-Google",
}
fails, notes = [], []


def get(url, ua="chrome", timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": UAS.get(ua, ua), "Accept": "*/*"})
    try:
        r = urllib.request.urlopen(req, timeout=timeout)
        return r.status, r.read().decode("utf-8", "replace"), r.headers
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace"), e.headers
    except Exception as e:
        return 0, str(e), {}


def expect(name, cond, detail=""):
    if not cond:
        fails.append({"name": name, "detail": str(detail)[:260]})
    print(("PASS " if cond else "FAIL ") + name + (" — " + str(detail)[:180] if detail else ""))


# sitemap
st, sm, _ = get(BASE + "/sitemap.xml")
expect("sitemap 200", st == 200, st)
locs = re.findall(r"<loc>(.*?)</loc>", sm)
expect("sitemap URL 14개", len(locs) == 14, len(locs))
expect("sitemap lastmod 2026-12-21", sm.count("<lastmod>2026-12-21</lastmod>") == len(locs), sm.count("2026-12-21"))
expect("sitemap URL 모두 BASE 도메인", all(l.startswith(BASE) for l in locs), [l for l in locs if not l.startswith(BASE)])

# robots / ads.txt
st, rb, _ = get(BASE + "/robots.txt")
expect("robots 200", st == 200)
expect("robots Allow + Sitemap", "Allow: /" in rb and f"Sitemap: {BASE}/sitemap.xml" in rb, rb.replace("\n", " | "))
st, ads, _ = get(BASE + "/ads.txt")
expect("ads.txt 200", st == 200)
expect("ads.txt 정확히 일치", ads.strip() == "google.com, pub-9322237054308441, DIRECT, f08c47fec0942fa0", repr(ads.strip()))

# assets
for a in ["/assets/style.css", "/assets/app.js", "/assets/favicon.svg"]:
    st, body, _ = get(BASE + a)
    expect(f"asset {a} 200", st == 200 and len(body) > 100, st)

# 404
st, body, _ = get(BASE + "/this-page-does-not-exist-xyz/")
expect("404 페이지가 404 상태", st == 404 and "찾으시는 페이지가 없습니다" in body, st)

# 전체 페이지 점검 (3개 UA)
pages = [BASE + "/"] + locs[1:]
internal_links = set()
for url in pages:
    path = url.replace(BASE, "") or "/"
    for ua in UAS:
        st, body, _ = get(url, ua)
        expect(f"[{ua}] {path} 200", st == 200, st)
        if ua == "chrome":
            expect(f"{path} canonical", f'<link rel="canonical" href="{url}">' in body, "canonical mismatch")
            expect(f"{path} og:url", f'<meta property="og:url" content="{url}">' in body, "og:url mismatch")
            expect(f"{path} adsense meta", 'name="google-adsense-account" content="ca-pub-9322237054308441"' in body, "missing ads meta")
            expect(f"{path} adsense script", "pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9322237054308441" in body, "missing ads script")
            expect(f"{path} noindex 없음", "noindex" not in body.lower(), "noindex found")
            expect(f"{path} canonical에 index.html 없음", "index.html" not in re.search(r'<link rel="canonical" href="([^"]+)"', body).group(1), "canonical has index.html")
            expect(f"{path} title/description", "<title>" in body and 'name="description"' in body, "")
            expect(f"{path} h1 1개", body.count("<h1") == 1, body.count("<h1"))
            expect(f"{path} 가짜/더미 문구 없음", all(x not in body.lower() for x in ["lorem ipsum", "todo:", "coming soon", "dummy"]), "")
            expect(f"{path} 옛 도메인 링크 없음", "ai-invite-hub.vercel.app" not in body, "old domain reference")
            for m in re.findall(r'href="(/[^"#?]*)"', body):
                internal_links.add(m)
            for m in re.findall(r'(?:src|href)="(/[^"#?]+\.(?:css|js|svg|png))"', body):
                internal_links.add(m)

print("내부 링크 수:", len(internal_links))
for l in sorted(internal_links):
    if l.startswith("/api"):
        continue
    full = BASE + l
    st, _, _ = get(full)
    if st not in (200,):
        st2, _, _ = get(BASE + l.rstrip("/") + "/" if not l.endswith("/") and "." not in l.split("/")[-1] else full)
        if st2 != 200:
            fails.append({"name": f"internal link {l}", "detail": st})
    print(("ok  " if st == 200 else "FAIL") + f" link {l} -> {st}")
expect("내부 데드링크 0", not any(f["name"].startswith("internal link") for f in fails))

# index 핵심 콘텐츠
st, idx, _ = get(BASE + "/")
expect("카탈로그 카드 105개", idx.count('class="acard"') == 105, idx.count('class="acard"'))
expect("가이드 카드 6개(메인)", idx.count('class="gcard"') == 6, idx.count('class="gcard"'))
expect("빈 게시판 안내 문구", "아직 등록된 확인된 초대장이 없습니다" in idx)
expect("pickle.com 도메인 수록", "pickle.com" in idx and "clickapp.io" in idx and "manus.im" in idx)
expect("공식 도메인 105개 도메인 표기", idx.count('acard__domain') == 105, idx.count('acard__domain'))

# 가이드 본문 분량
for loc in locs:
    if "/guides/" in loc and loc.rstrip("/").split("/")[-1] not in ("guides",):
        st, body, _ = get(loc)
        txt = re.sub(r"<[^>]+>", "", body)
        txt = re.sub(r"\s+", "", txt)
        expect(f"가이드 본문 2,500자+ {loc.split('/')[-2]}", len(txt) > 2500, len(txt))

print("\n=== LIVE SUMMARY ===")
print("FAILS:", len(fails))
for f in fails:
    print(" -", f["name"], f["detail"])
json.dump({"base": BASE, "pages": pages, "internal_links": sorted(internal_links), "fails": fails, "total_fails": len(fails)},
          open(os.path.join(OUT, "live_checks.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
sys.exit(1 if fails else 0)
