/* ============================================================
   LEADERBOARD — server-backed JSON hall of street fame.

   · Player name plate: 255 free-form chars, localStorage
     convenience cache, blank → default street name.
   · Auto run submission on death — single-shot, guarded by
     G.runSubmitted so one death never posts twice.
   · Leaderboard modal: fetch + safe-DOM table render with
     gold/silver/bronze ranks, weapon icon badges, loading /
     error / empty states and just-completed-run highlighting.

   XSS rule of the house: every player name reaches the DOM
   through textContent / title attributes ONLY — never
   innerHTML — so a 255-character hostile name stays a name.
   ============================================================ */
import { WEAPONS } from './weapons.js';
import UI from './ui.js';

const $ = s => document.querySelector(s);
const NAME_KEY = 'kc-player-name';
const DEFAULT_NAME = '無名街霸';
const NAME_MAX = 255;
const FETCH_TIMEOUT = 9000;

/* fetch + timeout + { ok:true } envelope unwrap, one shape for both routes. */
function fetchJson(url, opts) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), FETCH_TIMEOUT);
  return fetch(url, { ...opts, signal: ctl.signal })
    .finally(() => clearTimeout(timer))
    .then(async res => {
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || data.ok !== true) throw new Error((data && data.error) || `HTTP ${res.status}`);
      return data;
    });
}

/* Strip control chars + trim, then cap at 255 code points — the client
   mirror of the server's sanitization so both agree on the stored name. */
function cleanName(raw) {
  const cleaned = String(raw || '').replace(/[\u0000-\u001F\u007F-\u009F]/g, '').trim();
  return cleaned ? [...cleaned].slice(0, NAME_MAX).join('') : '';
}

export const LB = {
  el: {}, cache: null, highlightId: null, open: false, fetchSeq: 0,

  init() {
    const el = this.el;
    el.modal = $('#lb-modal');
    el.backdrop = $('#lb-backdrop');
    el.close = $('#lb-close');
    el.retry = $('#lb-retry');
    el.loading = $('#lb-loading');
    el.errorBox = $('#lb-error');
    el.errMsg = $('#lb-err-msg');
    el.tableWrap = $('#lb-table-wrap');
    el.tbody = $('#lb-tbody');
    el.empty = $('#lb-empty');
    el.nameInput = $('#player-name');
    el.nameCount = $('#name-count');
    el.goRank = $('#go-rank');

    /* ---- name plate ---- */
    if (el.nameInput) {
      el.nameInput.setAttribute('maxlength', String(NAME_MAX));
      // convenience cache only — returning players skip the retype
      let saved = '';
      try { saved = localStorage.getItem(NAME_KEY) || ''; } catch { /* private mode */ }
      el.nameInput.value = saved.slice(0, NAME_MAX);
      el.nameInput.addEventListener('input', () => this.syncCount());
      // Enter on the plate drops straight into the fight (arcade habit)
      el.nameInput.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.isComposing) {
          e.preventDefault();
          e.stopPropagation();
          el.nameInput.blur();
          const start = $('#btn-start');
          if (start) start.click();
        }
      });
      this.syncCount();
    }

    /* ---- modal chrome ---- */
    if (el.close) el.close.addEventListener('click', () => this.closeModal());
    if (el.backdrop) el.backdrop.addEventListener('click', () => this.closeModal());
    if (el.retry) el.retry.addEventListener('click', () => this.refresh());
    // ESC closes the board — capture phase, before the game's own handlers
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && this.open) {
        e.preventDefault();
        e.stopPropagation();
        this.closeModal();
      }
    }, true);
  },

  /* live character counter on the name plate (N / 255) */
  syncCount() {
    if (!this.el.nameCount || !this.el.nameInput) return;
    const n = [...this.el.nameInput.value].length;
    this.el.nameCount.textContent = n + ' / ' + NAME_MAX;
    this.el.nameCount.classList.toggle('full', n >= NAME_MAX);
  },

  /* ---------------- name plate ---------------- */
  savedName() {
    try { return cleanName(localStorage.getItem(NAME_KEY) || '') || DEFAULT_NAME; }
    catch { return DEFAULT_NAME; }
  },
  /* The plate is the single source of truth at submit time: what the
     player sees is what gets stored. A deliberately blanked plate falls
     back to the street default — the localStorage cache only ever
     PRE-FILLS the input on load, it never overrides an empty plate. */
  currentName() {
    const v = this.el.nameInput ? cleanName(this.el.nameInput.value) : '';
    return v || DEFAULT_NAME;
  },
  rememberName(name) {
    const clean = cleanName(name) || DEFAULT_NAME;
    try { localStorage.setItem(NAME_KEY, clean); } catch { /* private mode */ }
    if (this.el.nameInput && this.el.nameInput.value !== clean) {
      this.el.nameInput.value = clean;
      this.syncCount();
    }
  },

  /* ---------------- run submission ---------------- */
  buildPayload(G, name) {
    return {
      name,
      survivalSeconds: Math.max(0, Math.floor(G.time)),
      weapons: G.belt.map(i => (WEAPONS[i] ? WEAPONS[i].id : '')).filter(Boolean).slice(0, 4),
      kills: Math.max(0, G.kills | 0),
      level: Math.max(1, G.stats.lv | 0),
      bossKills: Math.max(0, (G.bossKills | 0)),
    };
  },

  /* Death hook — main.js guards with G.runSubmitted so a single death
     posts exactly once even if the death branch ever re-fires. The POST
     is fire-and-forget: the game loop never waits on the network. */
  onDeath(G) {
    if (G.runSubmitted) return;
    G.runSubmitted = true;
    this.submitRun(G);
  },

  async submitRun(G) {
    const name = this.currentName();
    this.rememberName(name);
    this.badge('submitting');
    try {
      const data = await fetchJson('/api/leaderboard', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(this.buildPayload(G, name)),
      });
      G.lastRunId = data.entry.id;
      G.lastRunRank = data.rank;
      this.highlightId = data.entry.id;
      this.cache = { entries: data.entries }; // fresh board, zero extra GET
      this.badge(data.rank <= 100 ? 'rank' : 'cut', data.rank);
    } catch (err) {
      this.badge('failed');
      console.warn('[leaderboard] run submission failed:', err.message);
    }
  },

  /* Dead-screen rank badge: submitting → RANK #N (or missed-the-cut). */
  badge(kind, rank) {
    const b = this.el.goRank;
    if (!b) return;
    b.classList.remove('hidden');
    b.classList.toggle('failed', kind === 'failed');
    b.textContent =
      kind === 'submitting' ? '⟳ SUBMITTING RUN…'
      : kind === 'rank' ? '★ RANK #' + rank
      : kind === 'cut' ? 'RANK #' + rank + ' · JUST MISSED THE TOP 100'
      : 'SUBMIT FAILED · SERVER OFFLINE?';
  },

  /* ---------------- modal ---------------- */
  async openModal() {
    if (!this.el.modal) return;
    this.open = true;
    this.el.modal.classList.remove('hidden');
    await this.refresh();
  },
  closeModal() {
    this.open = false;
    if (this.el.modal) this.el.modal.classList.add('hidden');
  },

  async refresh() {
    const seq = ++this.fetchSeq; // a newer open supersedes an in-flight fetch
    this.show('loading');
    try {
      const data = await fetchJson('/api/leaderboard');
      if (seq !== this.fetchSeq) return;
      this.cache = { entries: data.entries };
      this.render(this.cache.entries);
    } catch (err) {
      if (seq !== this.fetchSeq) return;
      if (this.cache) this.render(this.cache.entries); // stale board beats nothing
      else this.show('error', 'Could not reach the leaderboard server — ' + err.message);
    }
  },

  show(state, msg) {
    const el = this.el;
    el.loading.classList.toggle('hidden', state !== 'loading');
    el.errorBox.classList.toggle('hidden', state !== 'error');
    el.tableWrap.classList.toggle('hidden', state !== 'table');
    el.empty.classList.toggle('hidden', state !== 'empty');
    if (state === 'error' && msg && el.errMsg) el.errMsg.textContent = msg;
  },

  render(entries) {
    const tb = this.el.tbody;
    tb.textContent = ''; // wipe — textContent, not innerHTML
    if (!Array.isArray(entries) || !entries.length) { this.show('empty'); return; }
    const frag = document.createDocumentFragment();
    entries.forEach((e, i) => frag.appendChild(this.row(e, i + 1)));
    tb.appendChild(frag);
    this.show('table');
    // scroll the just-completed run into view, gold row + glow
    if (this.highlightId) {
      const row = tb.querySelector('tr[data-id="' + (window.CSS && CSS.escape ? CSS.escape(this.highlightId) : this.highlightId) + '"]');
      if (row) {
        row.classList.add('lb-you');
        const you = document.createElement('span');
        you.className = 'lb-youchip';
        you.textContent = 'YOU';
        row.querySelector('.lb-name-cell').appendChild(you); // sibling of the ellipsized name — never clipped
        row.scrollIntoView({ block: 'center' });
      }
    }
  },

  /* One table row — 100% DOM nodes, zero innerHTML. */
  row(e, rank) {
    const tr = document.createElement('tr');
    tr.dataset.id = String(e.id);

    // rank — gold / silver / bronze medal pills for the podium
    const tdRank = document.createElement('td');
    const pill = document.createElement('span');
    pill.className = 'lb-medal' + (rank <= 3 ? ' m' + rank : '');
    pill.textContent = '#' + rank;
    tdRank.appendChild(pill);
    tr.appendChild(tdRank);

    // name — textContent + title tooltip (full 255 chars on hover)
    const tdName = document.createElement('td');
    tdName.className = 'lb-name-cell';
    const span = document.createElement('span');
    span.className = 'lb-name';
    span.textContent = String(e.name);
    span.title = String(e.name);
    tdName.appendChild(span);
    tr.appendChild(tdName);

    // mins — server-formatted "14m 32s"
    const tdMins = document.createElement('td');
    tdMins.className = 'lb-mins';
    tdMins.textContent = String(e.minsFormatted || '');
    tr.appendChild(tdMins);

    // weapons — the carried loadout as vector icon badges
    const tdW = document.createElement('td');
    const wrap = document.createElement('span');
    wrap.className = 'lb-wpns';
    for (const wid of (Array.isArray(e.weapons) ? e.weapons : []).slice(0, 4)) {
      const wi = WEAPONS.findIndex(w => w.id === wid);
      if (wi < 0) continue;
      const w = WEAPONS[wi];
      const chip = document.createElement('span');
      chip.className = 'lb-wic';
      chip.title = w.name + ' · ' + w.en;
      const cv = document.createElement('canvas');
      cv.width = 30; cv.height = 30;
      UI.paintIcon(w.icon, cv.getContext('2d'), 30);
      chip.appendChild(cv);
      wrap.appendChild(chip);
    }
    if (!wrap.children.length) wrap.textContent = '—';
    tdW.appendChild(wrap);
    tr.appendChild(tdW);

    // kills — comma-grouped (1,420)
    const tdK = document.createElement('td');
    tdK.className = 'lb-kills';
    tdK.textContent = Number(e.kills || 0).toLocaleString('en-US');
    tr.appendChild(tdK);

    // telemetry — level reached + bosses dropped
    const tdLv = document.createElement('td');
    tdLv.className = 'lb-lv';
    tdLv.textContent = 'Lv.' + Number(e.level || 1);
    tr.appendChild(tdLv);

    const tdB = document.createElement('td');
    tdB.className = 'lb-boss';
    tdB.textContent = String(e.bossKills || 0);
    tr.appendChild(tdB);

    return tr;
  },
};

export default LB;