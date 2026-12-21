# 초대장 허브 — AI Agent Invite Hub

실제 출시된 AI 에이전트 105종을 공식 도메인과 함께 정리한 카탈로그와, **서버가 직접 5단계로 검증한 초대장 링크만 게시하는 실시간 게시판**입니다.
정적 HTML/CSS/JS 프론트 + Vercel Serverless Functions(`/api/*`) + Supabase(PostgREST) 공용 DB로 동작하며, 유료 결제·유료 플랜은 0원입니다.

- 라이브: <https://ai-invite-hub-two.vercel.app/>
- 저장소: <https://github.com/jominsu039-code/ai-invite-hub>

## 구성

| 경로 | 설명 |
| --- | --- |
| `/` | 히어로 + 실시간 링크 검증 콘솔 + 105종 카탈로그(검색·카테고리·그리드/리스트) + 초대장 게시판 + 가이드 |
| `/guides/` 외 7편 | 안전 점검·비교·무료 정리·초대제 현황·보안 체크리스트·나눔 관리·한국 지도 |
| `/about/` `/methodology/` `/privacy/` `/terms/` `/contact/` | 소개·검증 기준·개인정보처리방침·이용약관·문의 |
| `api/verify.js` | `POST /api/verify` — 실시간 링크 검증 (5단계) |
| `api/invites.js` | `GET /api/invites` 목록 · `POST /api/invites` 등록(서버 내부 재검증) |
| `api/invites/[id]/action.js` | `POST /api/invites/:id/action` — `used` / `report` |
| `api/_lib/` | 검증 코어(`verify.js`) · Supabase REST 헬퍼(`db.js`) · IP Rate Limit(`rate.js`) |
| `data/agents.json` | 105종 카탈로그 (공식 도메인·카테고리·요금·초대 방식·주의사항) |
| `data/official-domains.json` | 공식 도메인 화이트리스트 112개 (별칭 포함) |
| `db/schema.sql` | Supabase에 만든 `public.ai_invites` 테이블 정의 (RLS 활성, 서버 키 전용) |
| `build.py` + `content/` | 정적 페이지 생성기와 가이드·정책 콘텐츠 원본 |
| `assets/` | `style.css` · `app.js` · `favicon.svg` — v2.0 3D·글래스·벤토 디자인 시스템 (옵시디언 다크 기본 + 라이트 토글, 오로라 캔버스, 3D 플로팅 쇼케이스, 스포트라이트 카드) |
| `ads.txt` `robots.txt` `sitemap.xml` `404.html` | AdSense·검색·오류 페이지 |

## 5단계 서버 검증 (`POST /api/verify`)

1. **형식·프로토콜** — `https://` 필수(`http:`·`javascript:`·`data:` 차단), 공백·제어 문자 금지, 자격증명 금지, 443 외 포트 금지, 2,048자 제한
2. **도메인·SSRF** — DNS 조회 후 모든 IP가 공인 주소인지 확인. `127/8`, `10/8`, `172.16/12`, `192.168/16`, `169.254/16`, `100.64/10`, `::1`, `fc00::/7`, `fe80::/10` 등 차단, IP 리터럴 금지
3. **단축 URL** — `bit.ly`, `tinyurl.com`, `t.co`, `goo.gl`, `url.kr`, `han.gl`, `is.gd`, `rebrand.ly`, `shorturl.at`, `s.id`, `linktr.ee` 등 39개 서비스 차단(하위 도메인 포함)
4. **실제 접속** — 서버가 `GET`, 전체 6초 타임아웃, 리디렉션 최대 5회(매 홉마다 1~3단계·DNS 재검사), 응답 96KB까지만 읽어 `<title>` 추출. 2xx 통과, 404/410·5xx·타임아웃·연결 실패 거부
5. **공식 도메인 대조** — 최종 도착 도메인을 화이트리스트 112개와 대조 → `official: true`(공식 도메인 검증됨) / `false`(신규 도메인 — 검토 필요)

**HTTP 403(봇 차단)**: “봇 차단으로 자동 확인 불가”로 구분합니다. 공식 화이트리스트 도메인이면 화이트리스트 대조로 통과시키고(403 명시), 아니면 등록을 거부합니다.

**등록**: `POST /api/invites`는 서버 내부에서 검증을 다시 실행합니다. 클라이언트가 보낸 official/status 값은 저장에 쓰지 않습니다. 정규화 URL(호스트 소문자, `utm_*`·`gclid`·`fbclid` 제거, fragment 제거, 끝 슬래시 정리, 쿼리 정렬) 기준 중복을 막습니다.
**액션**: `used` → 사용 횟수 +1, 남은 수 −1(0장이면 `exhausted`로 게시판에서 내림) / `report` → 3회 누적 시 `hidden` 자동 숨김.

## 환경변수 (Vercel 프로젝트 설정)

| 변수 | 값 |
| --- | --- |
| `SUPABASE_URL` | `https://twoijxuzzfgaxzhuheaz.supabase.co` |
| `SUPABASE_SECRET_KEY` | Supabase secret key (서버 전용, 브라우저에 노출 금지) |

`SUPABASE_SECRET_KEY`는 기존 `apps-in-toss-hub` Supabase 프로젝트에 만든 **새 테이블 `ai_invites`**에만 접근합니다. 서비스 키는 Vercel 환경변수로만 두며 저장소에 커밋하지 않습니다.

## DB 스키마

`db/schema.sql` 참고. `public.ai_invites` 한 개 테이블이며 RLS를 켜고 정책을 두지 않아 `anon`/`publishable` 키로는 읽기·쓰기가 불가합니다(서버의 `service_role`만 접근).

## 로컬 실행

```bash
export PATH=/workspace/nodejs/node-v22.20.0-linux-x64/bin:$PATH
export SUPABASE_URL=... SUPABASE_SECRET_KEY=...
node _dev/local_server.js          # http://127.0.0.1:4173
python3 _dev/test_api.py           # API 통합 테스트 36건
python3 _dev/qa_local.py           # Playwright QA + screenshots/shots_local
python3 _dev/qa_v2.py [BASE] shots_v2   # v2.0 디자인 QA + 스크린샷 8종 이상 (데스크톱 1280x720 · 모바일 390x844)
```

## 배포

Vercel Hobby(무료) · GitHub `main` push 자동 배포. 정적 페이지는 `build.py`로 생성한 산출물이 저장소에 포함되어 있습니다(빌드 명령 없음, Output Directory 루트).
