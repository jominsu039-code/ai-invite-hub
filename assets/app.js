/* 초대장 허브 — app.js · v2.0 (3D 쇼케이스 · 글래스 · 벤토) */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var esc = function (s) { return String(s == null ? '' : s); };
  var reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var finePointer = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);

  /* ---------- theme (옵시디언 다크가 기본, 라이트는 토글) ---------- */
  function currentTheme() {
    var t = document.documentElement.getAttribute('data-theme');
    if (t === 'light' || t === 'dark') return t;
    return 'dark';
  }
  function applyThemeLabel() {
    var dark = currentTheme() === 'dark';
    $$('[data-theme-toggle]').forEach(function (b) {
      b.setAttribute('aria-label', dark ? '라이트 모드로 전환' : '다크 모드로 전환');
      b.setAttribute('title', dark ? '라이트 모드' : '다크 모드');
    });
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', dark ? '#050608' : '#EEF1F5');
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
  var tabsWrap = $('.tabs');
  var tabPill = $('.tabs__pill');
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

  function movePill() {
    if (!tabsWrap || !tabPill) return;
    var sel = tabsWrap.querySelector('.tab[aria-selected="true"]');
    if (!sel) return;
    tabPill.style.width = sel.offsetWidth + 'px';
    tabPill.style.height = sel.offsetHeight + 'px';
    tabPill.style.transform = 'translate(' + sel.offsetLeft + 'px,' + sel.offsetTop + 'px)';
    tabPill.classList.add('is-ready');
  }

  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      activeCat = t.getAttribute('data-cat');
      tabs.forEach(function (x) { x.setAttribute('aria-selected', x === t ? 'true' : 'false'); });
      movePill();
      if (tabsWrap && tabsWrap.scrollWidth > tabsWrap.clientWidth + 2) {
        try { tabsWrap.scrollTo({ left: Math.max(0, t.offsetLeft - 24), behavior: reducedMotion ? 'auto' : 'smooth' }); } catch (e) {}
      }
      applyCatalog();
    });
  });
  if (searchInput) searchInput.addEventListener('input', function () {
    if (activeCat !== 'all' && searchInput.value.trim()) {
      activeCat = 'all';
      tabs.forEach(function (x) { x.setAttribute('aria-selected', x.getAttribute('data-cat') === 'all' ? 'true' : 'false'); });
      movePill();
    }
    applyCatalog();
  });
  document.addEventListener('keydown', function (e) {
    var tag = (document.activeElement || {}).tagName || '';
    var typing = /input|textarea|select/i.test(tag);
    if (!searchInput) return;
    var isSlash = e.key === '/' && !typing;
    var isCmdK = (e.metaKey || e.ctrlKey) && String(e.key).toLowerCase() === 'k';
    if (isSlash || isCmdK) {
      e.preventDefault();
      searchInput.focus();
      try { searchInput.select(); } catch (err) {}
    }
  });
  movePill();
  window.addEventListener('resize', movePill);
  window.addEventListener('load', movePill);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(movePill).catch(function () {});
  setTimeout(movePill, 350);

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

  /* ---------- spotlight + 3D tilt (카드·벤토) ---------- */
  function initSpotlight() {
    if (!finePointer) return;
    var active = null;
    function reset() {
      if (!active) return;
      active.classList.remove('is-hover');
      active.style.removeProperty('--rx');
      active.style.removeProperty('--ry');
      active = null;
    }
    document.addEventListener('pointermove', function (e) {
      var t = e.target;
      var el = t && t.closest ? t.closest('.acard, [data-spot]') : null;
      if (!el) { reset(); return; }
      if (active && active !== el) reset();
      active = el;
      var r = el.getBoundingClientRect();
      var x = e.clientX - r.left, y = e.clientY - r.top;
      el.style.setProperty('--mx', x.toFixed(1) + 'px');
      el.style.setProperty('--my', y.toFixed(1) + 'px');
      if (el.classList.contains('acard')) {
        var rx = ((y / r.height) - 0.5) * -5.5;
        var ry = ((x / r.width) - 0.5) * 7;
        el.style.setProperty('--rx', rx.toFixed(2) + 'deg');
        el.style.setProperty('--ry', ry.toFixed(2) + 'deg');
        el.classList.add('is-hover');
      }
    }, { passive: true });
    document.addEventListener('pointerleave', reset);
    window.addEventListener('blur', reset);
  }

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
    (checks || []).forEach(function (c, i) {
      var li = stepsEl && stepsEl.querySelector('[data-step="' + c.key + '"]');
      if (!li) return;
      setTimeout(function () {
        li.setAttribute('data-state', c.state);
        li.classList.remove('is-flash');
        void li.offsetWidth;
        li.classList.add('is-flash');
        var d = li.querySelector('.step__detail');
        if (d) d.textContent = (STATE_TEXT[c.state] || c.state) + (c.detail ? ' · ' + c.detail : '');
        li.title = c.detail || '';
      }, i * 70);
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
        (panel || verdictEl).scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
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
          if (board) board.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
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
  var dbTile = $('#dbTile');
  var dbStatus = $('#dbStatus');
  var boardBusy = false;
  var pendingReports = {};

  function setDb(state) {
    if (!dbTile || !dbStatus) return;
    dbTile.classList.toggle('is-live', state === 'live');
    dbTile.classList.toggle('is-off', state === 'off');
    dbStatus.textContent = state === 'live' ? '연결됨 · 실시간' : (state === 'off' ? '연결 확인 불가' : '연결 확인 중…');
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = esc(text);
    return n;
  }
  function avatarNode(text, cls) {
    var av = el('span', (cls || 'mono-av') + ' ' + monoClass(text));
    av.setAttribute('aria-hidden', 'true');
    var inner = el('span', '', initialOf(text));
    av.appendChild(inner);
    return av;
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
      var av = avatarNode(it.final_domain || it.url);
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
          setDb('live');
          renderBoard(j);
          if (boardMeta) {
            var t = new Date();
            boardMeta.textContent = '마지막 확인 ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0') + ':' + String(t.getSeconds()).padStart(2, '0');
          }
          if (highlightId) {
            var node = boardList.querySelector('[data-id="' + highlightId + '"]');
            if (node) node.classList.add('is-new');
          }
        } else {
          setDb('off');
          if (boardMeta) boardMeta.textContent = '게시판을 불러오지 못했습니다.';
        }
      }).catch(function () {
        setDb('off');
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

  /* ---------- hero: 3D 글래스 오로라 / 메시 캔버스 ---------- */
  function initAurora() {
    var canvas = document.getElementById('auroraCanvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var hero = canvas.parentElement;
    var W = 0, H = 0, dpr = 1, raf = 0, visible = true, running = false;
    var BLOBS = [
      { c: '70,112,235', a: .20, r: .58, sx: .00020, sy: .00016, px: .22, py: .28 },
      { c: '36,180,160', a: .14, r: .50, sx: .00016, sy: .00022, px: .80, py: .32 },
      { c: '92,84,220', a: .12, r: .54, sx: .00012, sy: .00018, px: .56, py: .78 },
      { c: '24,160,220', a: .09, r: .42, sx: .00024, sy: .00013, px: .92, py: .72 },
      { c: '110,235,215', a: .06, r: .38, sx: .00018, sy: .00025, px: .06, py: .82 }
    ];

    function resize() {
      var r = hero.getBoundingClientRect();
      W = Math.max(1, Math.round(r.width));
      H = Math.max(1, Math.round(r.height));
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function draw(time) {
      if (!W || !H) return;
      var light = currentTheme() === 'light';
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
      var maxR = Math.max(W, H);
      for (var i = 0; i < BLOBS.length; i++) {
        var b = BLOBS[i];
        var x = (b.px + 0.15 * Math.sin(time * b.sx + i * 1.7)) * W;
        var y = (b.py + 0.13 * Math.cos(time * b.sy + i * 2.3)) * H;
        var rad = b.r * maxR * (1 + 0.10 * Math.sin(time * 0.0004 + i));
        var alpha = b.a * (light ? 0.34 : 1);
        var g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, 'rgba(' + b.c + ',' + alpha.toFixed(3) + ')');
        g.addColorStop(0.45, 'rgba(' + b.c + ',' + (alpha * 0.42).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(' + b.c + ',0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    function loop(now) {
      draw(now);
      raf = requestAnimationFrame(loop);
    }
    function start() {
      if (running || reducedMotion) return;
      running = true;
      raf = requestAnimationFrame(loop);
    }
    function stop() {
      running = false;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }
    resize();
    draw(1);
    if (!reducedMotion) start();
    if ('ResizeObserver' in window) {
      new ResizeObserver(function () { resize(); visible = true; if (!reducedMotion) start(); if (reducedMotion || !running) draw(performance.now()); }).observe(hero);
    } else {
      window.addEventListener('resize', function () { resize(); visible = true; draw(performance.now()); });
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) { if (!reducedMotion) start(); } else stop();
      }, { threshold: 0.02 }).observe(hero);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else { visible = true; start(); }
    });
    setInterval(function () {
      if (visible && !document.hidden && !running && !reducedMotion) { resize(); start(); }
    }, 1500);
    if (reducedMotion) {
      var mo = new MutationObserver(function () { draw(1); });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
  }

  /* ---------- hero: 3D 플로팅 쇼케이스 보드 (부유 레이어) ---------- */
  function initShowcase() {
    var stage = document.getElementById('stage');
    var tiltEl = document.getElementById('stageTilt');
    var orbit = document.getElementById('orbit');
    if (!stage || !tiltEl || !orbit) return;
    var ocards = Array.prototype.slice.call(orbit.querySelectorAll('.ocard'));
    var N = ocards.length;
    if (!N) return;
    /* 6장의 부유 레이어 — 코너 4장(0,1,4,5) + 좌우 중단 2장(2,3, 모바일 숨김) */
    var LAYOUT = [
      { fx: -0.84, fy: -0.70, z: 70, rot: -4 },
      { fx: 0.86, fy: -0.62, z: 30, rot: 3.5 },
      { fx: -0.985, fy: 0.03, z: 110, rot: -2.5, mid: true },
      { fx: 0.985, fy: 0.10, z: 15, rot: 4.5, mid: true },
      { fx: -0.80, fy: 0.73, z: 45, rot: 3 },
      { fx: 0.78, fy: 0.77, z: 85, rot: -3 }
    ];
    var maxX = 170, maxY = 235;
    var tsec = 0, rx = 0, ry = 0, trx = 0, tryy = 0;
    var raf = 0, last = 0, visible = true, running = false;

    function measure() {
      var w = stage.clientWidth || 520, h = stage.clientHeight || 540;
      var cw = ocards[0].offsetWidth || 170, ch = ocards[0].offsetHeight || 54;
      maxX = Math.max(40, w / 2 - cw / 2 - 10);
      maxY = Math.max(40, h / 2 - ch / 2 - 10);
    }
    function draw(now) {
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      if (!reducedMotion) tsec += dt;
      var swayY = reducedMotion ? 0 : Math.sin(tsec * 0.22) * 8;
      var swayX = reducedMotion ? 0 : Math.cos(tsec * 0.17 + 0.8) * 3.4;
      var swayZ = reducedMotion ? 0 : Math.sin(tsec * 0.13 + 0.3) * 1.1;
      rx += (trx - rx) * 0.085;
      ry += (tryy - ry) * 0.085;
      tiltEl.style.transform = 'rotateX(' + (rx + swayX).toFixed(2) + 'deg) rotateY(' + (ry + swayY).toFixed(2) + 'deg) rotateZ(' + swayZ.toFixed(2) + 'deg)';
      for (var i = 0; i < N; i++) {
        var L = LAYOUT[i] || LAYOUT[0];
        var ph = i * 1.31;
        var bobX = reducedMotion ? 0 : Math.cos(tsec * 0.9 + ph) * 3.5;
        var bobY = reducedMotion ? 0 : Math.sin(tsec * 1.1 + ph) * 6;
        var bobZ = reducedMotion ? 0 : Math.sin(tsec * 0.7 + ph * 1.7) * 16;
        var rot = L.rot + (reducedMotion ? 0 : Math.sin(tsec * 0.8 + ph) * 1.4);
        var x = L.fx * maxX + bobX;
        var y = L.fy * maxY + bobY;
        var z = L.z + bobZ;
        ocards[i].style.transform = 'translate(-50%, -50%) translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,' + z.toFixed(1) + 'px) rotateZ(' + rot.toFixed(2) + 'deg) rotateY(' + (-L.fx * 8).toFixed(1) + 'deg) rotateX(' + (L.fy * 5).toFixed(1) + 'deg)';
      }
    }
    function loop(now) { draw(now); raf = requestAnimationFrame(loop); }
    function start() {
      if (running || reducedMotion) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(loop);
    }
    function stop() {
      running = false;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    measure();
    draw(reducedMotion ? 0 : performance.now());
    start();
    window.addEventListener('resize', function () { measure(); visible = true; if (!reducedMotion) start(); if (reducedMotion) draw(performance.now()); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) { if (!reducedMotion) start(); } else stop();
      }, { threshold: 0.04 }).observe(stage);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else { visible = true; start(); }
    });
    setInterval(function () {
      if (visible && !document.hidden && !running && !reducedMotion) { measure(); start(); }
    }, 1500);
    if (finePointer && !reducedMotion) {
      var heroEl = stage.closest('.hero') || stage;
      heroEl.addEventListener('pointermove', function (e) {
        var r = stage.getBoundingClientRect();
        var nx = (e.clientX - (r.left + r.width / 2)) / Math.max(1, r.width / 2);
        var ny = (e.clientY - (r.top + r.height / 2)) / Math.max(1, r.height / 2);
        nx = Math.max(-1.3, Math.min(1.3, nx));
        ny = Math.max(-1.3, Math.min(1.3, ny));
        tryy = nx * 10;
        trx = -ny * 8;
        if (!running) { visible = true; start(); }
      }, { passive: true });
      heroEl.addEventListener('pointerleave', function () { trx = 0; tryy = 0; });
    }
  }

  initSpotlight();
  initAurora();
  initShowcase();
})();
