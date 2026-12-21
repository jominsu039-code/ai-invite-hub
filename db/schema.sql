-- 초대장 허브 — Supabase(Supabase Postgres) 테이블 정의
-- 2026-12-21, 기존 apps-in-toss-hub 프로젝트에 새 테이블로 생성 (다른 테이블은 건드리지 않음)

create table if not exists public.ai_invites (
  id uuid primary key default gen_random_uuid(),
  agent_slug text not null default '',
  agent_name text not null default '',
  url text not null,
  url_normalized text not null unique,
  final_url text not null default '',
  final_domain text not null default '',
  page_title text not null default '',
  official boolean not null default false,
  note text not null default '',
  share_scope text not null default '',
  status text not null default 'active',   -- active | exhausted | hidden
  remaining integer,                        -- null = 수량 제한 없음
  used_count integer not null default 0,
  report_count integer not null default 0,
  verify_code integer,                      -- 검증 당시 HTTP 상태 코드
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- RLS: 정책 없이 활성 → anon/publishable 키 접근 불가. 서버(service_role)만 접근.
alter table public.ai_invites enable row level security;
grant select, insert, update, delete on table public.ai_invites to service_role;
grant usage on schema public to service_role;

create index if not exists ai_invites_status_idx on public.ai_invites (status, created_at desc);

comment on table public.ai_invites is 'AI agent invite hub - server access only';
