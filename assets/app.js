/* 초대장 허브 — app.js */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var esc = function (s) { return String(s == null ? '' : s); };

  /* ---------- theme ---------- */
  function currentTheme() {
    var t = document.documentElement.getAttribute('data-theme');
    if (t === 'dark' || t === 'light') return t;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function applyThemeLabel() {
    var dark = currentTheme() === 'dark';
    $$('[data-theme-toggle]').forEach(function (b) {
      b.setAttribute('aria-label', dark ? '라이트 모드로 전환' : '다크 모드로 전환');
      b.setAttribute('title', dark ? '라이트 모드' : '다크 모드');
    });
  }
  $$('[data-theme-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('aih-theme', next); } catch (e) {}
      applyThemeLabel();
    });
  });
  applyThemeLabel();

  /* ---------- helpers ---------- */
  function toast(msg) {
    var t = $('#toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'toast';
      t.className = 'toast';
      t.setAttribute('role', 'status');
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('is-open');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('is-open'); }, 3200);
  }
  function timeAgo(iso) {
    var t = new Date(iso).getTime();
    if (!t || isNaN(t)) return '';
    var s = Math.max(0, Math.floor((Date.now() - t) / 1000));
    if (s < 45) return '방금 전';
    if (s < 3600) return Math.floor(s / 60) + '분 전';
    if (s < 86400) return Math.floor(s / 3600) + '시간 전';
    if (s < 86400 * 30) return Math.floor(s / 86400) + '일 전';
    var d = new Date(t);
    return d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate();
  }
  function fmtDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
  }
  function monoClass(str) {
    var h = 0, s = String(str || '');
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return 'm' + (h % 8);
  }
  function initialOf(str) {
    var s = String(str || '?').replace(/^www\./, '').trim();
    return (s.charAt(0) || '?').toUpperCase();
  }

  /* ---------- catalog ---------- */
  var catalogEl = $('#catalog');
  var cards = $$('.acard');
  var searchInput = $('#catalogSearch');
  var tabs = $$('.tab[data-cat]');
  var countEl = $('#catalogCount');
  var emptyEl = $('#emptyFilter');
  var activeCat = 'all';

  function applyCatalog() {
    if (!catalogEl) return;
    var q = (searchInput && searchInput.value || '').trim().toLowerCase();
    var shown = 0;
    cards.forEach(function (c) {
      var okCat = activeCat === 'all' || c.getAttribute('data-cat') === activeCat;
      var hay = c.getAttribute('data-search') || '';
      var okQ = !q || hay.indexOf(q) !== -1;
      if (okCat && okQ) { c.hidden = false; shown++; } else { c.hidden = true; }
    });
    if (countEl) countEl.textContent = String(shown);
    if (emptyEl) emptyEl.classList.toggle('is-open', shown === 0);
  }
  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      activeCat = t.getAttribute('data-cat');
      tabs.forEach(function (x) { x.setAttribute('aria-selected', x === t ? 'true' : 'false'); });
      applyCatalog();
    });
  });
  if (searchInput) searchInput.addEventListener('input', function () {
    if (activeCat !== 'all' && searchInput.value.trim()) {
      activeCat = 'all';
      tabs.forEach(function (x) { x.setAttribute('aria-selected', x.getAttribute('data-cat') === 'all' ? 'true' : 'false'); });
    }
    applyCatalog();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && searchInput && document.activeElement !== searchInput && !/input|textarea|select/i.test((document.activeElement || {}).tagName || '')) {
      e.preventDefault(); searchInput.focus();
    }
  });

  var viewBtns = $$('[data-view-btn]');
  function setView(v) {
    if (!catalogEl) return;
    catalogEl.setAttribute('data-view', v);
    viewBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-view-btn') === v ? 'true' : 'false'); });
    try { localStorage.setItem('aih-view', v); } catch (e) {}
  }
  viewBtns.forEach(function (b) {
    b.addEventListener('click', function () { setView(b.getAttribute('data-view-btn')); });
  });
  try {
    var savedView = localStorage.getItem('aih-view');
    if (savedView === 'list' || savedView === 'grid') setView(savedView);
  } catch (e) {}

  /* ---------- verify ---------- */
  var verifyForm = $('#verifyForm');
  var verifyInput = $('#verifyInput');
  var verifyPanel = $('#verifyPanel');
  var stepsEl = $('#verifySteps');
  var verdictEl = $('#verdict');
  var vBadge = $('#verdictBadge');
  var vMsg = $('#verdictMsg');
  var vCode = $('#verdictCode');
  var vFinal = $('#vFinalDomain');
  var vStatus = $('#vStatus');
  var vTitle = $('#vTitle');
  var vOfficial = $('#vOfficial');
  var vRegister = $('#verdictRegister');
  var vOpen = $('#verdictOpen');
  var vTime = $('#vTime');
  var running = false;

  var STEP_KEYS = ['format', 'host', 'shortener', 'fetch', 'official'];
  var STEP_LABELS = {
    format: '형식·프로토콜',
    host: '도메인·SSRF',
    shortener: '단축 URL',
    fetch: '실제 접속',
    official: '공식 도메인 대조'
  };
  function buildSteps() {
    if (!stepsEl) return [];
    stepsEl.innerHTML = '';
    return STEP_KEYS.map(function (k, i) {
      var li = document.createElement('li');
      li.className = 'step';
      li.setAttribute('data-step', k);
      li.setAttribute('data-state', 'wait');
      var no = document.createElement('span'); no.className = 'step__no'; no.textContent = '0' + (i + 1);
      var label = document.createElement('span'); label.className = 'step__label'; label.textContent = STEP_LABELS[k];
      var detail = document.createElement('span'); detail.className = 'step__detail'; detail.textContent = '대기 중';
      li.appendChild(no); li.appendChild(label); li.appendChild(detail);
      stepsEl.appendChild(li);
      return li;
    });
  }
  function setStep(k, state, detail) {
    var li = stepsEl && stepsEl.querySelector('[data-step="' + k + '"]');
    if (!li) return;
    li.setAttribute('data-state', state);
    var d = li.querySelector('.step__detail');
    if (d && detail != null) d.textContent = detail;
  }
  var STATE_TEXT = { wait: '대기', run: '확인 중', pass: '통과', warn: '주의', fail: '차단' };

  function renderChecks(checks, verdictKind) {
    (checks || []).forEach(function (c) {
      var li = stepsEl && stepsEl.querySelector('[data-step="' + c.key + '"]');
      if (!li) return;
      li.setAttribute('data-state', c.state);
      var d = li.querySelector('.step__detail');
      if (d) d.textContent = (STATE_TEXT[c.state] || c.state) + (c.detail ? ' · ' + c.detail : '');
      li.title = c.detail || '';
    });
  }

  function showVerdict(r) {
    if (!verdictEl) return;
    var kind, badge;
    if (r.ok && r.official) { kind = 'ok'; badge = '공식 도메인 검증됨'; }
    else if (r.ok) { kind = 'warn'; badge = '신규 도메인 — 검토 필요'; }
    else if (r.reason === 'bot_blocked') { kind = 'warn'; badge = '봇 차단으로 자동 확인 불가'; }
    else { kind = 'fail'; badge = '등록할 수 없는 링크'; }

    verdictEl.setAttribute('data-kind', kind);
    verdictEl.classList.add('is-open');
    try {
      var panel = document.getElementById('verify');
      var prect = (panel || verdictEl).getBoundingClientRect();
      if (prect.bottom > window.innerHeight - 8) {
        (panel || verdictEl).scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch (e) {}
    vBadge.textContent = badge;
    vMsg.textContent = r.message || '';
    vCode.textContent = (r.status ? 'HTTP ' + r.status : (r.code || r.reason || 'ERROR').toUpperCase());
    vFinal.textContent = r.finalDomain || r.finalUrl || '—';
    vStatus.textContent = r.status ? String(r.status) : '—';
    vTitle.textContent = r.title || '제목 없음';
    vOfficial.textContent = r.ok ? (r.official ? '공식 도메인 (' + (r.agentName || r.finalDomain) + ')' : '미등록 외부 도메인') : '대조 불가';
    vTime.textContent = (r.elapsedMs != null ? r.elapsedMs + 'ms · ' : '') + fmtDate(r.checkedAt || new Date().toISOString());
    if (vRegister) {
      vRegister.hidden = !r.ok;
      vRegister.setAttribute('data-url', r.ok ? (r.finalUrl || r.url) : '');
      vRegister.setAttribute('data-agent', r.ok && r.agentId ? r.agentId : '');
    }
    if (vOpen) {
      vOpen.hidden = !r.ok;
      if (r.ok) vOpen.setAttribute('href', r.finalUrl || r.url);
    }
  }

  function runVerify(rawUrl, opts) {
    if (!verifyForm || running) return;
    var url = String(rawUrl || '').trim();
    if (!url) { if (verifyInput) verifyInput.focus(); return; }
    if (verifyInput) verifyInput.value = url;
    running = true;
    var btn = $('#verifyBtn');
    if (btn) { btn.disabled = true; btn.textContent = '확인 중…'; }
    verifyPanel.classList.add('is-open');
    if (verdictEl) verdictEl.classList.remove('is-open');
    buildSteps();
    var idx = 0;
    var t0 = Date.now();
    setStep(STEP_KEYS[0], 'run', '확인 중…');
    var timer = setInterval(function () {
      idx = Math.min(idx + 1, 3);
      for (var i = 0; i < STEP_KEYS.length; i++) {
        var li = stepsEl.querySelector('[data-step="' + STEP_KEYS[i] + '"]');
        if (!li) continue;
        if (i < idx && li.getAttribute('data-state') === 'run') { li.setAttribute('data-state', 'pass'); li.querySelector('.step__detail').textContent = '통과'; }
        if (i === idx && li.getAttribute('data-state') === 'wait') { li.setAttribute('data-state', 'run'); li.querySelector('.step__detail').textContent = '확인 중…'; }
      }
    }, 260);

    fetch('/api/verify/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: url })
    }).then(function (res) {
      return res.json().then(function (j) { return { res: res, j: j }; });
    }).then(function (out) {
      clearInterval(timer);
      var r = out.j || {};
      if (!out.res.ok && !r.reason) r = { ok: false, reason: 'http_error', message: '검증 서버가 응답하지 않았습니다. 잠시 후 다시 시도해 주세요.' };
      r.elapsedMs = Date.now() - t0;
      renderChecks(r.checks, r.ok);
      showVerdict(r);
    }).catch(function () {
      clearInterval(timer);
      renderChecks(STEP_KEYS.map(function (k) { return { key: k, state: 'fail', detail: '요청 실패' }; }));
      showVerdict({ ok: false, reason: 'network', message: '검증 요청을 보내지 못했습니다. 연결을 확인하고 다시 시도해 주세요.' });
    }).then(function () {
      running = false;
      if (btn) { btn.disabled = false; btn.textContent = '5단계 검증'; }
    });
  }

  if (verifyForm) {
    verifyForm.addEventListener('submit', function (e) {
      e.preventDefault();
      runVerify(verifyInput.value);
    });
    $$('[data-example]').forEach(function (b) {
      b.addEventListener('click', function () { runVerify(b.getAttribute('data-example')); });
    });
  }
  if (vRegister) {
    vRegister.addEventListener('click', function () {
      openRegister({ url: vRegister.getAttribute('data-url'), agentId: vRegister.getAttribute('data-agent') });
    });
  }

  /* ---------- register modal ---------- */
  var dialog = $('#registerDialog');
  var regForm = $('#registerForm');
  var regUrl = $('#regUrl');
  var regAgent = $('#regAgent');
  var regScope = $('#regScope');
  var regRemaining = $('#regRemaining');
  var regNote = $('#regNote');
  var regError = $('#regError');
  var regSubmit = $('#regSubmit');

  var agentsData = [];
  try {
    var dataEl = $('#agents-data');
    if (dataEl) agentsData = JSON.parse(dataEl.textContent || '[]');
  } catch (e) { agentsData = []; }

  function showRegError(msg) {
    if (!regError) return;
    regError.textContent = msg;
    regError.classList.toggle('is-open', !!msg);
  }
  function openRegister(prefill) {
    if (!dialog) return;
    prefill = prefill || {};
    showRegError('');
    if (regUrl) regUrl.value = prefill.url || '';
    if (regAgent) regAgent.value = prefill.agentId || '';
    if (regScope) regScope.value = 'public';
    if (regRemaining) regRemaining.value = '';
    if (regNote) regNote.value = '';
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    setTimeout(function () { if (regUrl) regUrl.focus(); }, 40);
  }
  function closeRegister() {
    if (!dialog) return;
    if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open');
  }

  $$('[data-open-register]').forEach(function (b) {
    b.addEventListener('click', function (e) {
      e.preventDefault();
      openRegister({ url: b.getAttribute('data-url') || '', agentId: b.getAttribute('data-agent') || '' });
    });
  });
  if (regAgent) {
    regAgent.addEventListener('change', function () {
      var a = agentsData.filter(function (x) { return x.id === regAgent.value; })[0];
      if (a && regUrl && (!regUrl.value.trim() || regUrl.value.indexOf(a.domain) !== -1)) regUrl.value = a.url;
    });
  }
  if (dialog) {
    dialog.addEventListener('click', function (e) { if (e.target === dialog) closeRegister(); });
    $$('[data-close-modal]', dialog).forEach(function (b) { b.addEventListener('click', closeRegister); });
  }
  if (regForm) {
    regForm.addEventListener('submit', function (e) {
      e.preventDefault();
      showRegError('');
      var url = (regUrl.value || '').trim();
      if (!url) { showRegError('초대장 링크를 입력해 주세요.'); regUrl.focus(); return; }
      var payload = {
        url: url,
        agentId: regAgent && regAgent.value ? regAgent.value : undefined,
        shareScope: regScope ? regScope.value : 'public',
        note: regNote ? regNote.value.trim() : ''
      };
      if (regRemaining && regRemaining.value !== '') {
        var n = parseInt(regRemaining.value, 10);
        if (!isNaN(n)) payload.remaining = Math.max(0, Math.min(99, n));
      }
      if (regSubmit) { regSubmit.disabled = true; regSubmit.textContent = '서버에서 링크를 다시 확인하는 중…'; }
      fetch('/api/invites/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (j) { return { res: res, j: j }; });
      }).then(function (out) {
        if (out.res.ok && out.j.ok) {
          closeRegister();
          toast('초대장이 게시판에 등록되었습니다.');
          refreshBoard(out.j.invite && out.j.invite.id);
          var board = $('#board');
          if (board) board.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          var j = out.j || {};
          var r = j.result || {};
          var msg = j.error || r.message || '등록하지 못했습니다. 링크를 확인해 주세요.';
          if (r.status && !j.error) msg = msg + ' (HTTP ' + r.status + ')';
          if (regError) { showRegError(msg); regError.setAttribute('data-msg', msg); }
        }
      }).catch(function () {
        showRegError('등록 요청을 보내지 못했습니다. 연결을 확인하고 다시 시도해 주세요.');
      }).then(function () {
        if (regSubmit) { regSubmit.disabled = false; regSubmit.textContent = '검증 후 등록'; }
      });
    });
  }

  /* ---------- board ---------- */
  var boardList = $('#boardList');
  var boardEmpty = $('#boardEmpty');
  var boardMeta = $('#boardMeta');
  var boardLive = $('#boardLive');
  var inviteStat = $('#statInvites');
  var boardBusy = false;
  var pendingReports = {};

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = esc(text);
    return n;
  }

  function renderBoard(payload) {
    var list = (payload && payload.invites) || [];
    if (inviteStat) inviteStat.textContent = String(list.length);
    if (!boardList) return;
    boardList.innerHTML = '';
    if (!list.length) {
      if (boardEmpty) boardEmpty.hidden = false;
      return;
    }
    if (boardEmpty) boardEmpty.hidden = true;
    list.forEach(function (it) {
      var li = el('li', 'icard');
      li.setAttribute('data-id', it.id);

      var top = el('div', 'icard__top');
      var av = el('span', 'mono-av ' + monoClass(it.final_domain || it.url), initialOf(it.final_domain || it.url));
      av.setAttribute('aria-hidden', 'true');
      var who = el('div');
      who.style.minWidth = '0';
      who.appendChild(el('div', 'icard__name', it.agent_name || it.final_domain || 'AI 에이전트'));
      who.appendChild(el('div', 'icard__domain', it.final_domain || ''));
      var badge = el('span', 'icard__badge ' + (it.official ? 'is-official' : 'is-newdom'));
      badge.appendChild(el('span', 'dot'));
      badge.appendChild(document.createTextNode(it.official ? '공식 도메인' : '신규 도메인'));
      top.appendChild(av); top.appendChild(who); top.appendChild(badge);

      var urlBox = el('div', 'icard__url', it.url);

      var meta = el('div', 'icard__meta');
      if (it.share_scope) meta.appendChild(el('span', 'tag', it.share_scope));
      if (it.remaining !== null && it.remaining !== undefined) meta.appendChild(el('span', 'tag', '남은 초대 ' + it.remaining + '장'));
      else meta.appendChild(el('span', 'tag', '수량 제한 없음'));
      meta.appendChild(el('span', 'tag', '사용 ' + (it.used_count || 0) + '회'));
      if (it.report_count) meta.appendChild(el('span', 'tag', '신고 ' + it.report_count));

      li.appendChild(top);
      li.appendChild(urlBox);
      if (it.page_title) li.appendChild(el('div', 'icard__note', '페이지 제목 · ' + it.page_title));
      if (it.note) li.appendChild(el('div', 'icard__note', it.note));
      li.appendChild(meta);

      var foot = el('div', 'icard__foot');
      foot.appendChild(el('span', 'icard__time', timeAgo(it.created_at)));
      foot.appendChild(el('span', 'spacer'));

      var openA = el('a', 'linkbtn', '열기 ↗');
      openA.href = it.url;
      openA.target = '_blank';
      openA.rel = 'noopener noreferrer nofollow';
      foot.appendChild(openA);

      var useBtn = el('button', 'linkbtn', '사용 완료');
      useBtn.type = 'button';
      useBtn.addEventListener('click', function () { sendAction(it.id, 'used', useBtn); });
      foot.appendChild(useBtn);

      var repBtn = el('button', 'linkbtn', '신고');
      repBtn.type = 'button';
      repBtn.addEventListener('click', function () {
        var id = it.id;
        if (pendingReports[id]) {
          clearTimeout(pendingReports[id].t);
          delete pendingReports[id];
          sendAction(id, 'report', repBtn);
        } else {
          repBtn.textContent = '한 번 더 누르면 신고';
          repBtn.style.color = 'var(--danger)';
          pendingReports[id] = { t: setTimeout(function () { delete pendingReports[id]; repBtn.textContent = '신고'; repBtn.style.color = ''; }, 3200) };
        }
      });
      foot.appendChild(repBtn);

      li.appendChild(foot);
      boardList.appendChild(li);
    });
  }

  function sendAction(id, action, btn) {
    if (boardBusy) return;
    boardBusy = true;
    if (btn) btn.disabled = true;
    fetch('/api/invites/' + encodeURIComponent(id) + '/action/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: action })
    }).then(function (res) { return res.json().catch(function () { return {}; }); })
      .then(function (j) {
        if (j && j.ok) {
          if (action === 'used') toast(j.exhausted ? '사용 완료로 처리했습니다. 남은 초대가 0장이라 게시판에서 내려갑니다.' : '사용 완료로 처리했습니다.');
          else toast(j.hidden ? '신고가 누적되어 게시판에서 숨김 처리했습니다.' : '신고를 접수했습니다.');
          refreshBoard();
        } else {
          toast((j && j.error) || '요청을 처리하지 못했습니다.');
          if (btn) btn.disabled = false;
        }
      }).catch(function () {
        toast('연결이 불안정합니다. 잠시 후 다시 시도해 주세요.');
        if (btn) btn.disabled = false;
      }).then(function () { boardBusy = false; });
  }

  function refreshBoard(highlightId) {
    if (!boardList) return Promise.resolve();
    if (boardLive) boardLive.classList.add('is-loading');
    return fetch('/api/invites/', { headers: { 'Accept': 'application/json' } })
      .then(function (res) { return res.json(); })
      .then(function (j) {
        if (j && j.ok) {
          renderBoard(j);
          if (boardMeta) {
            var t = new Date();
            boardMeta.textContent = '마지막 확인 ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0') + ':' + String(t.getSeconds()).padStart(2, '0');
          }
          if (highlightId) {
            var node = boardList.querySelector('[data-id="' + highlightId + '"]');
            if (node) node.classList.add('is-new');
          }
        } else if (boardMeta) {
          boardMeta.textContent = '게시판을 불러오지 못했습니다.';
        }
      }).catch(function () {
        if (boardMeta) boardMeta.textContent = '게시판을 불러오지 못했습니다.';
      }).then(function () { if (boardLive) boardLive.classList.remove('is-loading'); });
  }

  if (boardList) {
    refreshBoard();
    var refreshBtn = $('#boardRefresh');
    if (refreshBtn) refreshBtn.addEventListener('click', function () { refreshBoard(); });
    setInterval(function () {
      if (document.visibilityState === 'visible') refreshBoard();
    }, 15000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') refreshBoard();
    });
  }
})();
