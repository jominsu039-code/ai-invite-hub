'use strict';

/** Supabase REST(PostgREST) 헬퍼 — 서버(service key)에서만 호출한다. */

function config() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || '';
  return { url: url.replace(/\/+$/, ''), key };
}

function dbConfigured() {
  const c = config();
  return !!(c.url && c.key);
}

class DbError extends Error {
  constructor(message, code, status) {
    super(message);
    this.code = code || 'db_error';
    this.status = status || 500;
  }
}

async function sb(path, opts) {
  opts = opts || {};
  const c = config();
  if (!c.url || !c.key) {
    throw new DbError('공용 DB 환경변수(SUPABASE_URL · SUPABASE_SECRET_KEY)가 설정되지 않았습니다.', 'db_not_configured', 503);
  }
  const headers = {
    'apikey': c.key,
    'Authorization': 'Bearer ' + c.key,
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  };
  if (opts.prefer) headers['Prefer'] = opts.prefer;
  let res;
  try {
    res = await fetch(c.url + '/rest/v1/' + path, {
      method: opts.method || 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
    });
  } catch (e) {
    throw new DbError('공용 DB에 연결하지 못했습니다.', 'db_unreachable', 502);
  }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
  if (!res.ok) {
    const code = (data && data.code) || 'db_error';
    const msg = (data && (data.message || data.hint)) || ('DB 오류 (HTTP ' + res.status + ')');
    throw new DbError(msg, code, res.status);
  }
  return { data, status: res.status };
}

const INVITE_COLUMNS = 'id,agent_slug,agent_name,url,url_normalized,final_url,final_domain,page_title,official,note,share_scope,status,remaining,used_count,report_count,verify_code,created_at,updated_at';

function publicInvite(row) {
  if (!row) return null;
  return {
    id: row.id,
    agent_slug: row.agent_slug || '',
    agent_name: row.agent_name || '',
    url: row.url,
    final_url: row.final_url || '',
    final_domain: row.final_domain || '',
    page_title: row.page_title || '',
    official: !!row.official,
    note: row.note || '',
    share_scope: row.share_scope || '',
    remaining: row.remaining === undefined ? null : row.remaining,
    used_count: row.used_count || 0,
    report_count: row.report_count || 0,
    verify_code: row.verify_code || null,
    created_at: row.created_at
  };
}

module.exports = { sb, dbConfigured, DbError, INVITE_COLUMNS, publicInvite };
