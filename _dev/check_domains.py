import json, re, sys, urllib.request, urllib.error, ssl, concurrent.futures, html

domains = sys.argv[1:]
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
ctx = ssl.create_default_context()

def check(d):
    url = "https://" + d
    out = {"domain": d, "status": None, "final": None, "title": None, "err": None}
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,application/xhtml+xml,*/*;q=0.8", "Accept-Language": "en-US,en;q=0.9,ko;q=0.8"})
        r = urllib.request.urlopen(req, timeout=14, context=ctx)
        body = r.read(65536).decode("utf-8", "ignore")
        out["status"] = r.status; out["final"] = r.geturl()
        m = re.search(r"<title[^>]*>(.*?)</title>", body, re.S | re.I)
        out["title"] = html.unescape(re.sub(r"\s+", " ", m.group(1)).strip())[:120] if m else ""
    except urllib.error.HTTPError as e:
        out["status"] = e.code; out["final"] = e.geturl()
        try:
            body = e.read(32768).decode("utf-8", "ignore")
            m = re.search(r"<title[^>]*>(.*?)</title>", body, re.S | re.I)
            out["title"] = html.unescape(re.sub(r"\s+", " ", m.group(1)).strip())[:120] if m else ""
        except Exception: pass
    except Exception as e:
        out["err"] = type(e).__name__ + ": " + str(e)[:100]
    return out

with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
    res = list(ex.map(check, domains))
for r in res:
    print(json.dumps(r, ensure_ascii=False))
