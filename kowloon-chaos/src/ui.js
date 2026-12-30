/* ============================================================
   UI — HUD binding, weapon dock, keycap cooldowns, level-up
   fortune cards, and the vector icon painter used everywhere.
   ============================================================ */
import { TAU, clamp, fmtTime } from './engine.js';
import { WEAPONS } from './weapons.js';
import E from './enemies.js';
import { CFG, getEffectiveArmor } from './config.js';
import A from './audio.js';

const $ = s => document.querySelector(s);
const RAR = ['STREET', 'DELUXE', 'LEGENDARY'];
const INK = '#120d1d';

/* Active-skill DURATION drain fractions per weapon:
   a = LMB skill remaining-time fraction, b = RMB skill.
   Drives the keycap drain overlay so timed buffs (Fizz Overdrive,
   Sit-Down Fort, Whirlwind…) are readable at a glance. */
const SKILL_DUR = [
  { a: p => p.dashT / 0.28, b: p => p.parryT / 1.2 },      // 0 neon cleaver
  null,                                                     // 1 waffle gatling (instant casts)
  null,                                                     // 2 charm fan (field skills)
  { a: p => p.launchT / 0.42 },                             // 3 mahjong cannon launch
  { b: p => p.spdBoostT / 3 },                              // 4 slipper stomp boost
  { b: p => p.sitT / 1.5 },                                 // 5 folding stool fort
  { a: p => p.whirlT / 0.85, b: p => p.launchT / 0.34 },   // 6 old ox cleaver
  { b: p => p.frenzyT / (p.frenzyMax || 4) },               // 7 shattered bottle — Fizz Overdrive
  { a: p => p.galeT / 0.3 },                                // 8 feather duster gale
];

export const UI = {
  el: {}, last: {}, hooks: null,

  init(G, hooks) {
    this.hooks = hooks;
    const el = this.el;
    el.xpFill = $('#xp-fill'); el.lvNum = $('#lv-num'); el.lvBadge = $('#lv-badge');
    el.buns = [...document.querySelectorAll('.bun-seg')];
    el.pips = [...document.querySelectorAll('#shield-pips .pip')];
    el.hpWrap = $('#hp-wrap');
    el.timer = $('#timer-txt'); el.kills = $('#kill-txt');
    el.bossBar = $('#boss-bar'); el.bossFill = $('#boss-fill'); el.bossName = $('#boss-name'); el.bossMods = $('#boss-mods');
    el.bossBanner = $('#boss-banner'); el.bbCn = $('#bb-cn'); el.bbEn = $('#bb-en');
    el.slots = [...document.querySelectorAll('.belt-slot')];
    el.medalCv = $('#medal-canvas'); el.medalName = $('#medal-name');
    el.kcS1 = $('#kc-s1'); el.kcS2 = $('#kc-s2');
    el.kcS1cd = el.kcS1.querySelector('.kc-cd'); el.kcS2cd = el.kcS2.querySelector('.kc-cd');
    el.kcS1ic = el.kcS1.querySelector('.kc-icon'); el.kcS2ic = el.kcS2.querySelector('.kc-icon');
    el.kcS1dur = el.kcS1.querySelector('.kc-dur'); el.kcS2dur = el.kcS2.querySelector('.kc-dur');
    el.s1Name = $('#s1-name'); el.s2Name = $('#s2-name');
    el.levelup = $('#levelup'); el.cards = $('#cards');
    el.refreshBtn = $('#btn-refresh');
    el.menu = $('#menu'); el.pause = $('#pause'); el.gameover = $('#gameover'); el.goStats = $('#go-stats');
    el.goBest = $('#go-best'); el.pauseStats = $('#pause-stats'); el.hint = $('#hint');
    el.goRank = $('#go-rank'); // dead-screen rank badge — LB.badge() drives its content
    // New Weapon Acquired reveal overlay (red pocket celebration)
    el.wpnReveal = $('#wpn-reveal'); el.wrCard = $('#wr-card');
    el.wrIcon = $('#wr-icon'); el.wrName = $('#wr-name'); el.wrEn = $('#wr-en');
    el.wrAil = $('#wr-ail'); el.wrSlot = $('#wr-slot'); el.wrSyn = $('#wr-syn');
    // left stats panel
    el.statsPanel = $('#stats-panel'); el.statsTab = $('#stats-tab');
    el.hudTop = $('#hud-top'); el.dock = $('#dock');
    this.G = G;
    G.statsOpen = !el.statsPanel.classList.contains('collapsed');
    el.synBox = $('#sp-syn'); el.pipWrap = $('#shield-pips');
    el.spV = {};
    el.spSub = {};
    document.querySelectorAll('#stats-rows .sp-v').forEach(v => { el.spV[v.dataset.k] = v; });
    document.querySelectorAll('#stats-rows .sp-sub').forEach(v => { el.spSub[v.dataset.k] = v; });
    document.querySelectorAll('#stats-rows .sp-ic').forEach(cv => this.paintIcon(cv.dataset.ic, cv.getContext('2d'), 24));
    el.statsTab.addEventListener('click', () => this.toggleStats());
    this.last = { lv: -1, hp: -1, sh: -1, hpMax: 0, xpPct: -1, bossPct: -1, time: '', kills: -1, wpn: -1, beltN: -1, boss: -1, bossMods: '', s1p: -1, s2p: -1, s1r: null, s2r: null, q1: -1, q2: -1, d1: false, d2: false, pipN: -1, syn: '', hintFade: false, bossIntro: '', sp: {}, statsT: -1, edTop: 1, edBot: 1, edLeft: 1, edBoss: 1 };

    // belt slot clicks — slot index 0-3
    el.slots.forEach((s, i) => s.addEventListener('click', () => { if (i < G.belt.length && G.state === 'play') this.hooks.onSwap(i); }));
    // draft reroll — spends one +1 Card Refresh charge
    if (el.refreshBtn) el.refreshBtn.addEventListener('click', () => { if (this.hooks.onDraftRefresh) this.hooks.onDraftRefresh(); });
    // weapon reveal — click anywhere dismisses the showcase early
    if (el.wpnReveal) el.wpnReveal.addEventListener('click', () => { if (this.hooks.onRevealDismiss) this.hooks.onRevealDismiss(); });
    $('#btn-start').addEventListener('click', () => this.hooks.onStart());
    $('#btn-retry').addEventListener('click', () => this.hooks.onReturnToMenu());
    $('#btn-pause-restart').addEventListener('click', () => this.hooks.onReturnToMenu());
    $('#btn-resume').addEventListener('click', () => this.hooks.onResume());
    // Leaderboard modal — start menu and dead screen share one hook
    const openLb = () => { if (this.hooks.onOpenLeaderboard) this.hooks.onOpenLeaderboard(); };
    $('#btn-menu-lb').addEventListener('click', openLb);
    $('#btn-go-lb').addEventListener('click', openLb);

    // title-screen starting weapon selector (all 9 kits)
    const tw = $('#title-weapons');
    WEAPONS.forEach((w, i) => {
      const slot = document.createElement('div');
      slot.className = 'tslot' + (i === 0 ? ' sel' : '');
      const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
      this.paintIcon(w.icon, cv.getContext('2d'), 64);
      const b = document.createElement('b'); b.textContent = i + 1;
      slot.appendChild(cv); slot.appendChild(b);
      slot.title = w.name + ' · ' + w.en;
      if (w.ailment) slot.title += ' · ' + w.ailment.toUpperCase() + ' ' + Math.round(w.baseAilmentChance * 100) + '%';
      slot.addEventListener('click', () => {
        tw.querySelectorAll('.tslot').forEach(q => q.classList.remove('sel'));
        slot.classList.add('sel');
        A.sfx('click');
        if (this.hooks.onPickStart) this.hooks.onPickStart(i);
      });
      tw.appendChild(slot);
    });
    this.paintMedal(G);
    this.paintBelt(G);
  },

  paintMedal(G) {
    if (!this.el.medalCv) return;
    const c = this.el.medalCv.getContext('2d');
    c.clearRect(0, 0, 120, 120);
    const w = WEAPONS[G.player.wpn];
    c.save();
    c.shadowColor = w.color; c.shadowBlur = 16;
    this.paintIcon(w.icon, c, 120);
    c.restore();
    this.el.medalName.textContent = w.name;
    this.el.medalName.style.color = w.color;
    this.el.medalName.title = w.ailment
      ? w.ailment.toUpperCase() + ' · Base chance ' + Math.round(w.baseAilmentChance * 100) + '%'
      : 'No ailment';
    // LMB / RMB cartoon-mouse keycaps with the active weapon's skill icons
    this.paintMouseKeycap(this.el.kcS1ic.getContext('2d'), 'L', w.s1.icon);
    this.paintMouseKeycap(this.el.kcS2ic.getContext('2d'), 'R', w.s2.icon);
    this.el.s1Name.textContent = w.s1.name;
    this.el.s2Name.textContent = w.s2.name;
    this.last.wpn = -1; // force belt refresh
  },

  /* Cartoon mouse: side 'L' highlights the left button (LMB), 'R' the right. */
  paintMouseKeycap(c, side, skillIcon) {
    c.clearRect(0, 0, 56, 56);
    c.save();
    c.translate(27, 26);
    c.lineJoin = 'round';
    // body
    c.fillStyle = '#e8e2d2';
    c.beginPath(); c.roundRect(-14, -20, 28, 40, 14); c.fill();
    c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
    // button seams
    c.beginPath(); c.moveTo(0, -20); c.lineTo(0, -5); c.stroke();
    c.beginPath(); c.moveTo(-14, -5); c.lineTo(14, -5); c.stroke();
    // glowing pressed button
    const left = side === 'L';
    const col = left ? '#ff2a85' : '#00e5ff';
    c.save();
    c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 9;
    c.beginPath();
    if (left) c.roundRect(-12.4, -18.4, 11, 12, [6, 2, 1, 1]);
    else c.roundRect(1.4, -18.4, 11, 12, [2, 6, 1, 1]);
    c.fill();
    c.restore();
    // scroll wheel
    c.fillStyle = INK;
    c.beginPath(); c.roundRect(-2, -16.5, 4, 8, 2); c.fill();
    // grip sheen
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-8, 4); c.quadraticCurveTo(0, 7, 8, 4); c.stroke();
    c.restore();
    // skill-icon badge, bottom-right corner
    c.save();
    c.translate(43, 43);
    c.fillStyle = '#1b1530';
    c.beginPath(); c.arc(0, 0, 12.5, 0, TAU); c.fill();
    c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke();
    c.save(); c.scale(0.36, 0.36); this.paintIcon(skillIcon, c, 64); c.restore();
    c.restore();
  },

  paintBelt(G) {
    if (!this.el.slots) return;
    this.el.slots.forEach((s, i) => {
      const cv = s.querySelector('.belt-ic');
      const c = cv.getContext('2d');
      c.clearRect(0, 0, 52, 52);
      const has = i < G.belt.length;
      if (has) {
        const w = WEAPONS[G.belt[i]];
        this.paintIcon(w.icon, c, 52);
        s.title = w.ailment
          ? w.en + ' · ' + w.ailment.toUpperCase() + ' ' + Math.round(w.baseAilmentChance * 100) + '%'
          : w.en;
      } else s.title = 'Locked weapon slot';
      s.classList.toggle('locked', !has);
      s.classList.toggle('active', G.player.slot === i);
    });
  },

  popSlot(i) {
    const s = this.el.slots[i];
    s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop');
  },

  /* ---------------- GEAR BONUS ledger (weapon → stat synergies) ----------------
     Repainted only when the belt changes — every equipped weapon's
     permanent defensive/offensive passive listed with its colour dot. */
  paintSyn(G) {
    const box = this.el.synBox;
    if (!box) return;
    const key = G.belt.join(',');
    if (key === this.last.syn) return;
    this.last.syn = key;
    let html = '';
    for (const i of G.belt) {
      const s = CFG.syn[i];
      if (!s) continue;
      html += '<div class="syn-row"><i style="background:' + WEAPONS[i].color + '"></i>' +
        '<b style="color:' + WEAPONS[i].color + '">' + WEAPONS[i].name + '</b>' +
        '<span>' + s.txt + '</span></div>';
    }
    box.innerHTML = html || '<div class="syn-row syn-empty">acquire weapons for gear bonuses</div>';
  },

  update(G) {
    const L = this.last, el = this.el, p = G.player;
    // XP
    const xpPct = Math.round(clamp(p.xp / p.xpNext * 100, 0, 100) * 10) / 10;
    if (xpPct !== L.xpPct) { L.xpPct = xpPct; el.xpFill.style.width = xpPct + '%'; }
    if (G.stats.lv !== L.lv) {
      L.lv = G.stats.lv; el.lvNum.textContent = L.lv;
      el.lvBadge.classList.remove('bump'); void el.lvBadge.offsetWidth; el.lvBadge.classList.add('bump');
    }
    // HP buns
    const segs = 5, filled = Math.ceil(p.hp / p.maxHp * segs - 0.001);
    if (filled !== L.hp || p.maxHp !== L.hpMax) {
      L.hp = filled; L.hpMax = p.maxHp;
      el.buns.forEach((b, i) => b.classList.toggle('empty', i >= filled));
      el.hpWrap.classList.toggle('low', p.hp / p.maxHp < 0.34);
    }
    // shield pips
    const pipN = G.stats.maxShield;
    if (pipN !== L.pipN) { // dynamic pip count — melee gear can push past 5
      L.pipN = pipN;
      while (el.pipWrap.children.length < pipN) {
        const pip = document.createElement('span');
        pip.className = 'pip';
        el.pipWrap.appendChild(pip);
      }
      while (el.pipWrap.children.length > pipN) el.pipWrap.removeChild(el.pipWrap.lastChild);
      el.pips = [...el.pipWrap.children];
    }
    if (pipN !== L.pipN || p.shield !== L.sh) {
      L.sh = p.shield;
      el.pips.forEach((pip, i) => pip.classList.toggle('off', i >= p.shield));
    }
    // timer / kills
    const ts = fmtTime(G.time);
    if (ts !== L.time) { L.time = ts; el.timer.textContent = ts; }
    if (G.kills !== L.kills) { L.kills = G.kills; el.kills.textContent = G.kills; }
    // boss bar — descriptor from enemies.bossBarInfo (duo aggregates HP)
    const bi = E.bossBarInfo(G);
    if (bi) {
      el.bossBar.classList.remove('hidden');
      el.bossBar.dataset.boss = bi.key;
      if (bi.name !== L.boss) { L.boss = bi.name; el.bossName.textContent = bi.name; }
      const bossPct = Math.round(clamp(bi.frac * 100, 0, 100) * 10) / 10;
      if (bossPct !== L.bossPct) { L.bossPct = bossPct; el.bossFill.style.width = bossPct + '%'; }
      // repeat-evolution chips — palette + elite modifiers under the bar
      const modKey = (bi.pal ? bi.pal.id : '') + '#' + (bi.mods ? bi.mods.map(m => m.id).join(',') : '') + (bi.super ? '~S' : '');
      if (modKey !== L.bossMods) {
        L.bossMods = modKey;
        let html = '';
        if (bi.super) html += '<span class="bm-chip bm-sup"><b>超級首領</b><i>SUPER BOSS</i></span>';
        if (bi.pal) html += '<span class="bm-chip bm-pal" style="--bmcol:' + bi.pal.col + '"><b>' + bi.pal.cn + '</b><i>' + bi.pal.en + '</i></span>';
        if (bi.mods) for (const m of bi.mods) html += '<span class="bm-chip"><b>' + m.cn + '</b><i>' + m.en + '</i></span>';
        el.bossMods.innerHTML = html;
        el.bossMods.classList.toggle('hidden', !html);
      }
    } else {
      el.bossBar.classList.add('hidden');
      L.boss = -1;
      L.bossMods = '';
    }
    // boss intro banner — DOM-driven (Particles.callout is disabled)
    if (G.bossIntroT > 0 && G.bossIntro) {
      const bn = G.bossIntro;
      if (bn.cn !== L.bossIntro) {
        L.bossIntro = bn.cn;
        el.bbCn.textContent = bn.cn;
        el.bbEn.textContent = bn.en || '';
        el.bossBanner.style.setProperty('--bcol', bn.col || '#ff1744');
        el.bossBanner.classList.remove('hidden');
        el.bossBanner.classList.remove('bannerin');
        void el.bossBanner.offsetWidth;
        el.bossBanner.classList.add('bannerin');
      }
    } else if (L.bossIntro !== '') {
      L.bossIntro = '';
      el.bossBanner.classList.add('hidden');
    }
    // weapon change refresh
    if (p.wpn !== L.wpn) { L.wpn = p.wpn; this.paintMedal(G); this.paintBelt(G); }
    // belt grew (new weapon equipped) → repaint slots
    if (G.belt.length !== L.beltN) { L.beltN = G.belt.length; this.paintBelt(G); }
    // keycap cooldowns
    const cds = p.wcd[p.wpn], def = WEAPONS[p.wpn];
    const p1 = cds.s1 / def.s1.cd, p2 = cds.s2 / def.s2.cd;
    if (Math.abs(p1 - L.s1p) > 0.01) { L.s1p = p1; el.kcS1cd.style.setProperty('--p', p1); }
    if (Math.abs(p2 - L.s2p) > 0.01) { L.s2p = p2; el.kcS2cd.style.setProperty('--p', p2); }
    const r1 = p1 <= 0, r2 = p2 <= 0;
    if (r1 !== L.s1r) { L.s1r = r1; el.kcS1.classList.toggle('ready', r1); }
    if (r2 !== L.s2r) { L.s2r = r2; el.kcS2.classList.toggle('ready', r2); }
    // active-skill duration overlays (frenzy drain, sit fort, whirl…)
    // NOTE: the boolean flip is checked INDEPENDENTLY of the epsilon so a
    // near-zero tail sample (e.g. 0.0125 → 0) can never leave the overlay
    // latched on the keycap after the buff expires.
    const dur = SKILL_DUR[p.wpn] || {};
    const q1 = dur.a ? clamp(dur.a(p), 0, 1) : 0;
    const q2 = dur.b ? clamp(dur.b(p), 0, 1) : 0;
    const d1 = q1 > 0, d2 = q2 > 0;
    if (d1 !== L.d1 || Math.abs(q1 - L.q1) > 0.015) { L.q1 = q1; L.d1 = d1; el.kcS1dur.style.setProperty('--q', q1); el.kcS1.classList.toggle('dur', d1); }
    if (d2 !== L.d2 || Math.abs(q2 - L.q2) > 0.015) { L.q2 = q2; L.d2 = d2; el.kcS2dur.style.setProperty('--q', q2); el.kcS2.classList.toggle('dur', d2); }
    // hint strip fades away once the controls are muscle memory
    const wantFade = G.time > 26;
    if (wantFade !== L.hintFade) { L.hintFade = wantFade; el.hint.classList.toggle('faded', wantFade); }
    // edge clearance — HUD clusters recede when the player crowds a screen edge
    this.updateEdgeDim(G);
    // left stats panel — skip formatting & DOM churn while collapsed, throttle to 10Hz
    if (G.statsOpen && (L.statsT < 0 || G.time - L.statsT >= 0.1 || G.time < L.statsT)) {
      L.statsT = G.time;
      this.updateStats(G);
    }
  },

  /* Edge clearance: the HUD cluster nearest a screen edge fades back when the
     player crowds it, so the hazard border and arena read through. Per-frame
     lerp toward the target; DOM writes only on meaningful change. */
  updateEdgeDim(G) {
    const el = this.el, p = G.player, L = this.last;
    if (!el.hudTop || !el.dock) return;
    const cam = G.cam, zoom = cam.zoom || 1;
    const psx = (p.x - cam.x - cam.shx - G.vw / 2) * zoom + G.vw / 2;
    const psy = (p.y - cam.y - cam.shy - G.vh / 2) * zoom + G.vh / 2;
    const near = (d, r) => { const u = clamp(1 - d / r, 0, 1); return u * u * (3 - 2 * u); };
    const D = this.edgeDim || (this.edgeDim = { top: 1, bot: 1, left: 1 });
    const tTop = 1 - 0.7 * near(psy, 240);
    const tBot = 1 - 0.7 * near(G.vh - psy, 250);
    const tLeft = 1 - 0.7 * near(psx, 240);
    const k = 0.16;
    D.top += (tTop - D.top) * k; D.bot += (tBot - D.bot) * k; D.left += (tLeft - D.left) * k;
    const put = (node, v, key) => { if (Math.abs(v - L[key]) > 0.01) { L[key] = v; node.style.opacity = v.toFixed(2); } };
    put(el.hudTop, D.top, 'edTop');
    if (el.bossBar) put(el.bossBar, D.top, 'edBoss');
    put(el.dock, D.bot, 'edBot');
    if (el.statsPanel) put(el.statsPanel, D.left, 'edLeft');
  },

  toggleStats() {
    if (!this.el.statsPanel) return;
    this.el.statsPanel.classList.toggle('collapsed');
    if (this.G) {
      this.G.statsOpen = !this.el.statsPanel.classList.contains('collapsed');
      if (this.G.statsOpen) { this.last.statsT = -1; this.updateStats(this.G); }
    }
    A.sfx('click');
  },

  /* ---------------- live player stats panel ---------------- */
  updateStats(G) {
    const p = G.player, s = G.stats, L = this.last;
    /* Sign-aware delta formatting: the stat pool can run negative (debuff
       / debt cards), so deltas show a true minus sign (U+2212) instead of
       "+-14%". Absolute multipliers (×dmg, ×critDmg) and derived rows
       (dred, shield) read naturally signed or already floor at 0. */
    const sgn = (v, f) => (v < 0 ? '−' : '+') + f(Math.abs(v));
    const sgnPct = v => sgn(v, x => Math.round(x * 100));
    const sgnNum = v => sgn(v, x => (Number.isInteger(v) ? x : x.toFixed(1)));
    const vals = {
      hp: Math.ceil(p.hp) + '/' + p.maxHp,
      regen: s.regen !== 0 ? sgn(s.regen, x => x.toFixed(1)) + '/s' : '—',
      dmg: '×' + s.dmg.toFixed(2),
      skmult: '×' + ((G.wsm && G.wsm[p.wpn]) || 1).toFixed(2),
      atkspd: sgnPct(s.rate - 1) + '%',
      cdr: Math.round(s.cdr * 100) + '%',
      spd: sgnPct(s.spd - 1) + '%',
      crit: Math.round(s.crit * 100) + '%',
      critd: '×' + s.critDmg.toFixed(2),
      armor: Math.round(s.armor * 100) + '%',
      /* True mitigation at a glance: effective damage reduction after the
         hyperbolic curve, with the raw armor pool as context underneath. */
      dred: (getEffectiveArmor(s.armor) * 100).toFixed(1) + '%',
      drsub: 'ARMOR ' + Math.round(s.armor * 100) + '%',
      magnet: String(Math.round(s.magnet)),
      shield: p.shield + '/' + G.stats.maxShield,
      aoe: sgnPct(s.aoe - 1) + '%',
      proj: sgnNum(s.proj),
      pierce: sgnNum(s.pierce),
      summon: sgnNum(s.summons),
      psize: sgnPct(s.projSize || 0) + '%',
      pspd: sgnPct(s.projSpeed || 0) + '%',
      xpg: sgnPct((s.xpGain || 1) - 1) + '%',
      drop: sgnPct((s.dropRate || 1) - 1) + '%',
      ailchance: sgnPct(s.ailmentChance || 0) + '%',
      aileffect: sgnPct(s.ailmentEffect || 0) + '%',
      ailduration: sgnPct(s.ailmentDuration || 0) + '%',
    };
    for (const k in vals) {
      if (L.sp[k] !== vals[k]) {
        L.sp[k] = vals[k];
        const el = this.el.spV[k] || this.el.spSub[k];
        if (el) el.textContent = vals[k];
      }
    }
  },

  /* ---------------- level-up draft ---------------- */
  showLevelUp(G, choices, cb) {
    const el = this.el;
    el.cards.innerHTML = '';
    choices.forEach((ch, i) => {
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <span class="keyhint">KEY ${i + 1}</span>
        <span class="rar r${ch.rarity}">${RAR[ch.rarity]}</span>
        <canvas class="cicon" width="112" height="112"></canvas>
        <h3>${ch.name}</h3>
        <div class="cn">${ch.cn}</div>
        <p>${ch.descLive ? ch.descLive(G) : ch.desc}</p>`;
      const c = card.querySelector('.cicon').getContext('2d');
      this.paintIcon(ch.icon, c, 112);
      card.addEventListener('click', () => { A.sfx('cardpick'); cb(ch); });
      el.cards.appendChild(card);
    });
    this.paintRefresh(G);
    el.levelup.classList.remove('hidden');
  },
  hideLevelUp() { this.el.levelup.classList.add('hidden'); },

  /* "Refresh All (N)" — charge counter + disabled state. */
  paintRefresh(G) {
    const b = this.el.refreshBtn;
    if (!b) return;
    const n = G.cardRefreshes || 0;
    b.innerHTML = '⟳ Refresh All <b>(' + n + ')</b>';
    b.disabled = n <= 0;
    b.classList.toggle('empty', n <= 0);
  },

  /* ---------------- New Weapon Acquired reveal ----------------
     Full celebration card for a red-pocket weapon grant: spring-in card,
     glowing rim, icon, Chinese/English names, ailment tag and the live
     CFG.syn gear bonus. Click / Space / Enter dismisses (main.js). */
  showWeaponReveal(G, idx) {
    const el = this.el;
    if (!el.wpnReveal) return;
    const w = WEAPONS[idx];
    el.wrName.textContent = w.name;
    el.wrName.style.color = w.color;
    el.wrEn.textContent = w.en;
    el.wrAil.textContent = w.ailment
      ? w.ailment.toUpperCase() + ' · ' + Math.round(w.baseAilmentChance * 100) + '% BASE'
      : 'NO AILMENT';
    el.wrSlot.textContent = 'BELT SLOT ' + G.belt.length + ' / 4';
    el.wrSyn.textContent = 'GEAR BONUS · ' + ((CFG.syn[idx] && CFG.syn[idx].txt) || '—');
    const c = el.wrIcon.getContext('2d');
    c.clearRect(0, 0, 150, 150);
    c.save();
    c.shadowColor = w.color; c.shadowBlur = 22;
    this.paintIcon(w.icon, c, 150);
    c.restore();
    el.wpnReveal.classList.remove('hidden');
    // retrigger the spring-in + rim-glow animations on every grant
    el.wrCard.style.animation = 'none';
    void el.wrCard.offsetWidth;
    el.wrCard.style.animation = '';
  },
  hideWeaponReveal() {
    if (this.el.wpnReveal) this.el.wpnReveal.classList.add('hidden');
  },

  showMenu(v) { this.el.menu.classList.toggle('hidden', !v); },
  showPause(G, v) {
    if (v && G) {
      // run snapshot so the pause screen answers "how am I doing?" at a glance
      const names = G.belt.map((w, i) =>
        `<span class="pb-w" style="color:${WEAPONS[w].color}">${WEAPONS[w].name}${i === G.player.slot ? ' ★' : ''}</span>`
      ).join('<span class="pb-sep">◆</span>');
      this.el.pauseStats.innerHTML =
        `<div class="pb-row"><b>${fmtTime(G.time)}</b> survived &nbsp;·&nbsp; <b>${G.kills}</b> lanternned &nbsp;·&nbsp; <b>LV ${G.stats.lv}</b></div>` +
        `<div class="pb-row">${names}</div>`;
    }
    this.el.pause.classList.toggle('hidden', !v);
  },
  showGameOver(G) {
    const kpm = G.time > 5 ? (G.kills / (G.time / 60)).toFixed(1) : '0.0';
    // best-run persistence — every death gets a number to chase
    let best = null;
    try { best = JSON.parse(localStorage.getItem('kc-best')); } catch { /* private mode */ }
    const cur = { time: Math.floor(G.time), kills: G.kills, lv: G.stats.lv };
    const beat = !best || cur.time > best.time || (cur.time === best.time && cur.kills > best.kills);
    if (beat) { try { localStorage.setItem('kc-best', JSON.stringify(cur)); } catch { /* ignore */ } }
    this.el.goStats.innerHTML = `
      <div><div class="v">${fmtTime(G.time)}</div><div class="k">SURVIVED</div></div>
      <div><div class="v">${G.kills}</div><div class="k">GHOSTS LANTERNNED</div></div>
      <div><div class="v">${kpm}</div><div class="k">KILLS / MIN</div></div>
      <div><div class="v">${G.stats.lv}</div><div class="k">LEVEL</div></div>
      <div><div class="v">${G.bossKills | 0}</div><div class="k">BOSSES DROPPED</div></div>`;
    this.el.goBest.innerHTML = best
      ? (beat && best.time !== cur.time ? '<span class="newbest">NEW BEST!</span> ' : '') +
        `BEST · ${fmtTime(best.time)} · ${best.kills} KILLS · LV ${best.lv}`
      : '';
    if (this.el.goRank) this.el.goRank.classList.add('hidden'); // LB.badge() re-shows it once the POST resolves
    this.el.gameover.classList.remove('hidden');
  },
  hideGameOver() { this.el.gameover.classList.add('hidden'); },

  /* ---------------- vector icon painter (±28 box, scaled) ---------------- */
  paintIcon(id, ctx, s) {
    ctx.save();
    ctx.translate(s / 2, s / 2);
    ctx.scale(s / 64, s / 64);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const ink = (w = 3) => { ctx.strokeStyle = '#120d1d'; ctx.lineWidth = w; ctx.stroke(); };
    switch (id) {
      case 'cleaver': {
        ctx.fillStyle = '#3a3050';
        ctx.beginPath(); ctx.roundRect(-22, -2, 14, 9, 4); ctx.fill(); ink();
        ctx.save(); ctx.shadowColor = '#ff2a85'; ctx.shadowBlur = 10;
        ctx.fillStyle = '#ffd7ea';
        ctx.beginPath(); ctx.roundRect(-10, -14, 32, 20, [3, 9, 9, 3]); ctx.fill();
        ctx.strokeStyle = '#ff2a85'; ctx.lineWidth = 2.6; ctx.stroke();
        ctx.restore();
        break;
      }
      case 'waffle': {
        ctx.fillStyle = '#8d5524';
        ctx.beginPath(); ctx.roundRect(-22, -8, 24, 18, 6); ctx.fill(); ink();
        ctx.fillStyle = '#f0a830';
        ctx.beginPath(); ctx.arc(10, -6, 8, 0, TAU); ctx.fill(); ink(2.6);
        ctx.beginPath(); ctx.arc(14, 6, 8, 0, TAU); ctx.fill(); ink(2.6);
        ctx.fillStyle = '#d18a1e';
        for (const [dx, dy] of [[8, -8], [12, -4], [12, 4], [16, 8]]) { ctx.beginPath(); ctx.arc(dx, dy, 1.8, 0, TAU); ctx.fill(); }
        break;
      }
      case 'fan': {
        ctx.fillStyle = '#e8b877';
        ctx.beginPath(); ctx.moveTo(-16, 16); ctx.arc(-16, 16, 34, -1.35, -0.1); ctx.closePath(); ctx.fill(); ink();
        ctx.strokeStyle = '#c62828'; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-16, 16); ctx.lineTo(6, -12); ctx.moveTo(-16, 16); ctx.lineTo(14, -4); ctx.moveTo(-16, 16); ctx.lineTo(17, 4);
        ctx.stroke();
        ctx.fillStyle = '#ffd54a';
        ctx.beginPath(); ctx.roundRect(4, -18, 11, 18, 2); ctx.fill(); ink(2.4);
        ctx.strokeStyle = '#c62828'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(7, -13); ctx.lineTo(12, -13); ctx.moveTo(9.5, -13); ctx.lineTo(9.5, -6); ctx.stroke();
        break;
      }
      case 'mahjong': {
        ctx.fillStyle = '#f7f3e8';
        ctx.beginPath(); ctx.roundRect(-14, -18, 28, 36, 5); ctx.fill(); ink(3.4);
        ctx.fillStyle = '#00a651';
        ctx.font = '700 22px "Microsoft JhengHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('發', 0, 1);
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-10, -13); ctx.lineTo(4, -13); ctx.stroke();
        break;
      }
      case 'dash': {
        ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (const yy of [-12, 0, 12]) { ctx.beginPath(); ctx.moveTo(-24, yy); ctx.lineTo(-8, yy); ctx.stroke(); }
        ctx.fillStyle = '#ffe082';
        ctx.beginPath();
        ctx.moveTo(4, -20); ctx.lineTo(-6, 2); ctx.lineTo(2, 2); ctx.lineTo(-2, 20); ctx.lineTo(14, -4); ctx.lineTo(5, -4); ctx.lineTo(12, -20);
        ctx.closePath(); ctx.fill(); ink(3);
        break;
      }
      case 'parry': {
        for (const a of [-0.45, 0.45]) {
          ctx.save(); ctx.rotate(a);
          ctx.strokeStyle = '#7cb342'; ctx.lineWidth = 7; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, 20); ctx.stroke();
          ctx.strokeStyle = '#120d1d'; ctx.lineWidth = 1.6;
          for (const yy of [-12, 0, 12]) { ctx.beginPath(); ctx.moveTo(-3.5, yy); ctx.lineTo(3.5, yy); ctx.stroke(); }
          ctx.restore();
        }
        ctx.fillStyle = '#fff';
        ctx.save(); ctx.shadowColor = '#00e5ff'; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill(); ctx.restore();
        break;
      }
      case 'bomb': {
        ctx.fillStyle = '#8a4d16';
        ctx.beginPath(); ctx.arc(-4, 4, 15, 0, TAU); ctx.fill(); ink(3.2);
        ctx.fillStyle = '#c9762a';
        ctx.beginPath(); ctx.arc(-8, 0, 9, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#ff6d1f'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let i = 0; i < 7; i++) {
          const a = i / 7 * TAU;
          ctx.beginPath(); ctx.moveTo(-4 + Math.cos(a) * 18, 4 + Math.sin(a) * 18); ctx.lineTo(-4 + Math.cos(a) * 24, 4 + Math.sin(a) * 24); ctx.stroke();
        }
        break;
      }
      case 'stove': {
        ctx.fillStyle = '#3d4356';
        ctx.beginPath(); ctx.roundRect(-18, 2, 36, 14, 4); ctx.fill(); ink(3);
        ctx.fillStyle = '#4fc3f7';
        ctx.beginPath(); ctx.ellipse(0, 2, 9, 5, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e8e2d2';
        ctx.beginPath(); ctx.roundRect(-12, -16, 24, 18, 5); ctx.fill(); ink(3);
        ctx.strokeStyle = '#120d1d'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(12, -12); ctx.lineTo(19, -15); ctx.lineTo(19, -9); ctx.closePath();
        ctx.fillStyle = '#e8e2d2'; ctx.fill(); ctx.stroke();
        break;
      }
      case 'vortex': {
        ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(0, 0, 8 + i * 7, i * 1.8, i * 1.8 + 4.2);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffe9a0';
        for (const [dx, dy] of [[-20, -14], [18, -18], [22, 12]]) {
          ctx.save(); ctx.translate(dx, dy); ctx.rotate(dx * 0.1);
          ctx.beginPath(); ctx.roundRect(-4, -6, 8, 12, 1.5); ctx.fill(); ink(2);
          ctx.restore();
        }
        break;
      }
      case 'cage': {
        ctx.strokeStyle = '#00e676'; ctx.lineWidth = 3.4;
        ctx.save(); ctx.shadowColor = '#00e676'; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.ellipse(0, 0, 22, 19, 0, 0, TAU); ctx.stroke();
        ctx.restore();
        ctx.lineWidth = 2.4;
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * TAU;
          ctx.save(); ctx.translate(Math.cos(a) * 22, Math.sin(a) * 19); ctx.rotate(a + Math.PI / 2);
          ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.moveTo(-5, 4);
          ctx.moveTo(-5, 4); ctx.lineTo(-1, 4); ctx.moveTo(1, 4); ctx.lineTo(5, 4);
          ctx.stroke();
          ctx.restore();
        }
        break;
      }
      case 'pong': {
        for (const s2 of [-1, 1]) {
          ctx.save(); ctx.translate(s2 * 13, 0); ctx.rotate(s2 * 0.25);
          ctx.fillStyle = '#f7f3e8';
          ctx.beginPath(); ctx.roundRect(-8, -14, 16, 28, 4); ctx.fill(); ink(3);
          ctx.fillStyle = s2 < 0 ? '#00a651' : '#ff1744';
          ctx.font = '700 13px "Microsoft JhengHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(s2 < 0 ? '發' : '中', 0, 1);
          ctx.restore();
        }
        ctx.fillStyle = '#ffc400';
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * TAU, r = i % 2 ? 4 : 9;
          const x = Math.cos(a) * r, y = Math.sin(a) * r - 0;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.closePath(); ctx.fill(); ink(2);
        break;
      }
      case 'wall': {
        for (let i = -1; i <= 1; i++) {
          ctx.save(); ctx.translate(i * 15, Math.abs(i) * 3); ctx.rotate(i * 0.12);
          ctx.fillStyle = '#f7f3e8';
          ctx.beginPath(); ctx.roundRect(-7, -13, 14, 26, 3.5); ctx.fill(); ink(2.8);
          ctx.fillStyle = i === 0 ? '#ffc400' : '#00a651';
          ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, TAU); ctx.fill();
          ctx.restore();
        }
        break;
      }
      case 'boots': {
        ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-24, -8); ctx.lineTo(-10, -8); ctx.moveTo(-26, 2); ctx.lineTo(-12, 2); ctx.stroke();
        ctx.fillStyle = '#2e9e5b';
        ctx.beginPath(); ctx.ellipse(4, 4, 15, 8, -0.2, 0, TAU); ctx.fill(); ink(3);
        ctx.strokeStyle = '#120d1d'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-2, -2); ctx.lineTo(6, 4); ctx.moveTo(6, -3); ctx.lineTo(10, 4); ctx.stroke();
        break;
      }
      case 'fist': {
        ctx.fillStyle = '#f0c089';
        ctx.beginPath(); ctx.roundRect(-13, -10, 26, 22, 8); ctx.fill(); ink(3.2);
        ctx.strokeStyle = '#120d1d'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-6, -10); ctx.lineTo(-6, 0); ctx.moveTo(0, -10); ctx.lineTo(0, 0); ctx.moveTo(6, -10); ctx.lineTo(6, 0); ctx.stroke();
        ctx.strokeStyle = '#ffc400'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (const [a, r0, r1] of [[-2.4, 16, 23], [-0.7, 16, 23], [0.9, 16, 23]]) {
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0 - 4); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1 - 4); ctx.stroke();
        }
        break;
      }
      case 'heart': {
        ctx.fillStyle = '#ff1744';
        ctx.beginPath();
        ctx.moveTo(0, 18);
        ctx.bezierCurveTo(-24, 2, -20, -18, 0, -8);
        ctx.bezierCurveTo(20, -18, 24, 2, 0, 18);
        ctx.fill(); ink(3.2);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath(); ctx.ellipse(-7, -6, 5, 3, -0.6, 0, TAU); ctx.fill();
        break;
      }
      case 'bun': {
        ctx.fillStyle = '#e8a33d';
        ctx.beginPath(); ctx.arc(0, 2, 17, 0, TAU); ctx.fill(); ink(3.2);
        ctx.strokeStyle = '#b57120'; ctx.lineWidth = 2;
        for (const [a, b] of [[-6, -4], [0, -7], [6, -3]]) {
          ctx.beginPath(); ctx.moveTo(a - 3, b - 2.4); ctx.lineTo(a + 3, b + 2.4); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,240,200,0.6)';
        ctx.beginPath(); ctx.ellipse(-4, -4, 5, 3, -0.5, 0, TAU); ctx.fill();
        break;
      }
      case 'magnet': {
        ctx.lineWidth = 8; ctx.lineCap = 'butt';
        ctx.strokeStyle = '#120d1d';
        ctx.beginPath(); ctx.arc(0, -2, 12, Math.PI, 0); ctx.moveTo(-12, -2); ctx.lineTo(-12, 14); ctx.moveTo(12, -2); ctx.lineTo(12, 14); ctx.stroke();
        ctx.strokeStyle = '#ff1744'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(0, -2, 12, Math.PI, 0); ctx.moveTo(-12, -2); ctx.lineTo(-12, 14); ctx.stroke();
        ctx.strokeStyle = '#00e5ff';
        ctx.beginPath(); ctx.moveTo(-12, 8); ctx.lineTo(-12, 14); ctx.moveTo(12, 8); ctx.lineTo(12, 14); ctx.stroke();
        break;
      }
      case 'clock': {
        ctx.fillStyle = '#fdf6e3';
        ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU); ctx.fill(); ink(3.2);
        ctx.strokeStyle = '#120d1d'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -9); ctx.moveTo(0, 0); ctx.lineTo(7, 3); ctx.stroke();
        ctx.strokeStyle = '#ff2a85'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, 23, -0.6, 1.6); ctx.stroke();
        ctx.fillStyle = '#ff2a85';
        ctx.beginPath(); ctx.moveTo(14, 19); ctx.lineTo(23, 13); ctx.lineTo(15, 8); ctx.closePath(); ctx.fill();
        break;
      }
      case 'shield': {
        ctx.fillStyle = '#c9a06a';
        ctx.beginPath();
        ctx.moveTo(0, 20); ctx.bezierCurveTo(-20, 10, -18, -12, 0, -18); ctx.bezierCurveTo(18, -12, 20, 10, 0, 20);
        ctx.fill(); ink(3.2);
        ctx.fillStyle = '#8a5a2b';
        ctx.beginPath(); ctx.arc(0, -2, 6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.ellipse(-5, -9, 4, 2.4, -0.5, 0, TAU); ctx.fill();
        break;
      }
      case 'lantern': {
        ctx.fillStyle = '#ffc400';
        ctx.beginPath(); ctx.roundRect(-7, -22, 14, 5, 2); ctx.fill(); ink(2.4);
        ctx.fillStyle = '#ff3d5e';
        ctx.beginPath(); ctx.ellipse(0, 0, 15, 14, 0, 0, TAU); ctx.fill(); ink(3.2);
        ctx.strokeStyle = 'rgba(160,20,50,0.6)'; ctx.lineWidth = 1.8;
        for (const yy of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(-13.5, yy); ctx.quadraticCurveTo(0, yy + 3, 13.5, yy); ctx.stroke(); }
        ctx.fillStyle = '#ffc400';
        ctx.beginPath(); ctx.roundRect(-6, 13, 12, 5, 2); ctx.fill(); ink(2.4);
        break;
      }
      /* ---- new-weapon icon bank ---- */
      case 'slipper': {
        ctx.save(); ctx.rotate(-0.25);
        ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(-14, 0, 16, 2.2, 4.1); ctx.stroke();
        ctx.fillStyle = '#f4f7fb';
        ctx.beginPath(); ctx.ellipse(4, 2, 17, 10, 0, 0, TAU); ctx.fill(); ink(3.2);
        ctx.fillStyle = '#3f7fd8';
        ctx.beginPath(); ctx.ellipse(4, 3.5, 13, 6.5, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#2c6bdc'; ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(-2, 1); ctx.quadraticCurveTo(4, -6, 10, 1); ctx.stroke();
        ctx.restore();
        break;
      }
      case 'stool': {
        ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-11, 0); ctx.lineTo(-16, 18); ctx.moveTo(11, 0); ctx.lineTo(16, 18);
        ctx.moveTo(-11, 0); ctx.lineTo(16, 18); ctx.moveTo(11, 0); ctx.lineTo(-16, 18);
        ctx.stroke();
        ctx.strokeStyle = '#d7dce6'; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-11, 0); ctx.lineTo(-16, 18); ctx.moveTo(11, 0); ctx.lineTo(16, 18);
        ctx.stroke();
        ctx.fillStyle = '#e8232f';
        ctx.beginPath(); ctx.roundRect(-17, -8, 34, 10, 5); ctx.fill(); ink(3.2);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath(); ctx.roundRect(-13, -6, 12, 3, 2); ctx.fill();
        break;
      }
      case 'oxc': {
        ctx.save(); ctx.rotate(-0.5);
        ctx.fillStyle = '#8d5524';
        ctx.beginPath(); ctx.roundRect(-22, -4, 14, 9, 4); ctx.fill(); ink(3);
        ctx.fillStyle = '#dfe6ee';
        ctx.beginPath(); ctx.roundRect(-9, -14, 30, 24, [3, 9, 9, 3]); ctx.fill(); ink(3.2);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-4, 6); ctx.lineTo(16, 6.5); ctx.stroke();
        ctx.fillStyle = 'rgba(255,42,60,0.8)';
        ctx.beginPath(); ctx.arc(14, -8, 2.6, 0, TAU); ctx.fill();
        ctx.restore();
        break;
      }
      case 'bottle': {
        ctx.save(); ctx.rotate(0.3);
        ctx.fillStyle = '#2e9e5b';
        ctx.beginPath(); ctx.roundRect(-8, -6, 16, 26, 6); ctx.fill(); ink(3);
        ctx.beginPath(); ctx.roundRect(-4, -20, 8, 16, 3); ctx.fill(); ink(3);
        // jagged broken neck
        ctx.fillStyle = '#1b1530';
        ctx.beginPath();
        ctx.moveTo(-4, -20); ctx.lineTo(-1, -16); ctx.lineTo(2, -20); ctx.lineTo(4, -17); ctx.lineTo(4, -20);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath(); ctx.roundRect(-5, -2, 4, 16, 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#7dffb8';
        for (const [dx, dy] of [[14, -16], [18, -8], [12, -22]]) {
          ctx.save(); ctx.translate(dx, dy); ctx.rotate(dx);
          ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(2.6, 2.4); ctx.lineTo(-2.6, 2.4); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        break;
      }
      case 'duster': {
        ctx.strokeStyle = '#b07a3c'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-16, 18); ctx.lineTo(0, 2); ctx.stroke();
        ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-16, 18); ctx.lineTo(0, 2); ctx.stroke();
        const cols = ['#ff8ac2', '#ffd54a', '#7dffb8', '#9fd8ff', '#ff8ac2'];
        for (let i = 0; i < 5; i++) {
          const a = -2.4 + i * 0.42;
          ctx.save(); ctx.translate(2, 0); ctx.rotate(a);
          ctx.fillStyle = cols[i];
          ctx.beginPath(); ctx.ellipse(11, 0, 12, 4.2, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(18,13,29,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.restore();
        }
        break;
      }
      case 'momaim': {
        ctx.save(); ctx.rotate(-0.3);
        ctx.save(); ctx.shadowColor = '#ffd54a'; ctx.shadowBlur = 10;
        ctx.fillStyle = '#ffd54a';
        ctx.beginPath(); ctx.ellipse(0, 4, 14, 8, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-5, 3); ctx.quadraticCurveTo(0, -2, 5, 3); ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(2, -2, 19, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(2, -25); ctx.lineTo(2, -19); ctx.moveTo(2, 15); ctx.lineTo(2, 21); ctx.stroke();
        break;
      }
      case 'stomp': {
        ctx.save(); ctx.rotate(-0.6); ctx.translate(0, -8);
        ctx.fillStyle = '#f4f7fb';
        ctx.beginPath(); ctx.ellipse(0, 0, 15, 9, 0, 0, TAU); ctx.fill(); ink(3);
        ctx.fillStyle = '#3f7fd8';
        ctx.beginPath(); ctx.ellipse(0, 1.5, 11, 5.5, 0, 0, TAU); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#59b7ff'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.ellipse(0, 14, 22, 7, 0, 0.15, Math.PI - 0.15); ctx.stroke();
        ctx.strokeStyle = '#e8f6ff'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(0, 14, 13, 4, 0, 0.3, Math.PI - 0.3); ctx.stroke();
        break;
      }
      case 'chair': {
        ctx.save(); ctx.rotate(0.7); ctx.translate(0, -8);
        ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-8, 0); ctx.lineTo(-12, 9); ctx.moveTo(8, 0); ctx.lineTo(12, 9);
        ctx.moveTo(-8, 0); ctx.lineTo(12, 9); ctx.moveTo(8, 0); ctx.lineTo(-12, 9);
        ctx.stroke();
        ctx.fillStyle = '#e8232f';
        ctx.beginPath(); ctx.roundRect(-11, -5, 22, 7, 3); ctx.fill(); ink(2.6);
        ctx.restore();
        ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(0, -6, 20, 3.4, 5.6); ctx.stroke();
        ctx.fillStyle = '#ffc400';
        ctx.beginPath();
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? 3.5 : 8; const x = Math.cos(a) * r, y = 16 + Math.sin(a) * r * 0.6; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.closePath(); ctx.fill(); ink(2);
        break;
      }
      case 'sit': {
        ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-9, 4); ctx.lineTo(-14, 18); ctx.moveTo(9, 4); ctx.lineTo(14, 18);
        ctx.moveTo(-9, 4); ctx.lineTo(14, 18); ctx.moveTo(9, 4); ctx.lineTo(-14, 18);
        ctx.stroke();
        ctx.fillStyle = '#e8232f';
        ctx.beginPath(); ctx.roundRect(-14, -2, 28, 8, 4); ctx.fill(); ink(3);
        // seated silhouette + shield pip
        ctx.fillStyle = '#f6cfa5';
        ctx.beginPath(); ctx.arc(0, -12, 8, 0, TAU); ctx.fill(); ink(2.8);
        ctx.fillStyle = '#0affd8';
        ctx.beginPath(); ctx.roundRect(-5, -14, 10, 4, 2); ctx.fill();
        ctx.fillStyle = '#c9a06a';
        ctx.beginPath(); ctx.moveTo(16, -14); ctx.bezierCurveTo(10, -17, 11, -25, 16, -27); ctx.bezierCurveTo(21, -25, 22, -17, 16, -14); ctx.fill(); ink(2.2);
        break;
      }
      case 'whirl': {
        ctx.strokeStyle = '#e53950'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(0, 0, 9 + i * 7, i * 1.9, i * 1.9 + 4.4);
          ctx.stroke();
        }
        ctx.save(); ctx.rotate(0.6);
        ctx.fillStyle = '#dfe6ee';
        ctx.beginPath(); ctx.roundRect(-4, -14, 14, 11, [2, 5, 5, 2]); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.fillStyle = '#8d5524';
        ctx.beginPath(); ctx.roundRect(-9, -10, 7, 5, 2); ctx.fill(); ctx.stroke();
        ctx.restore();
        break;
      }
      case 'guill': {
        ctx.save(); ctx.rotate(1.9);
        ctx.fillStyle = '#8d5524';
        ctx.beginPath(); ctx.roundRect(-20, -3.5, 12, 8, 3); ctx.fill(); ink(2.8);
        ctx.fillStyle = '#dfe6ee';
        ctx.beginPath(); ctx.roundRect(-9, -11, 26, 21, [3, 8, 8, 3]); ctx.fill(); ink(3);
        ctx.restore();
        ctx.strokeStyle = '#e53950'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 8, 18, 0.3, Math.PI - 0.3); ctx.stroke();
        ctx.fillStyle = '#e53950';
        ctx.beginPath(); ctx.moveTo(0, 20); ctx.quadraticCurveTo(-4, 25, 0, 27); ctx.quadraticCurveTo(4, 25, 0, 20); ctx.fill();
        break;
      }
      case 'nova': {
        ctx.fillStyle = '#ffc400';
        ctx.beginPath();
        for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = i % 2 ? 6 : 15; const x = Math.cos(a) * r, y = Math.sin(a) * r - 4; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.closePath(); ctx.fill(); ink(2.8);
        ctx.fillStyle = '#3ddc84';
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * TAU + 0.4;
          ctx.save(); ctx.translate(Math.cos(a) * 21, Math.sin(a) * 21 - 4); ctx.rotate(a);
          ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-2, -2.6); ctx.lineTo(-2, 2.6); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = '#7dffb8';
        for (const [dx, dy] of [[-14, 18], [0, 21], [14, 18]]) { ctx.beginPath(); ctx.arc(dx, dy, 2.2, 0, TAU); ctx.fill(); }
        break;
      }
      case 'frenzy': {
        ctx.save(); ctx.rotate(-0.2);
        ctx.fillStyle = '#2e9e5b';
        ctx.beginPath(); ctx.roundRect(-7, -4, 14, 22, 5); ctx.fill(); ink(2.8);
        ctx.beginPath(); ctx.roundRect(-3.5, -16, 7, 13, 2.5); ctx.fill(); ink(2.8);
        ctx.restore();
        ctx.fillStyle = '#c9a06a';
        ctx.save(); ctx.translate(8, -18); ctx.rotate(0.5);
        ctx.beginPath(); ctx.roundRect(-3, -5, 6, 7, 2); ctx.fill(); ink(2);
        ctx.restore();
        ctx.fillStyle = '#b8ffd9';
        for (const [dx, dy] of [[12, -12], [16, -18], [-12, -14], [-16, -20], [4, -24]]) { ctx.beginPath(); ctx.arc(dx, dy, 1.8, 0, TAU); ctx.fill(); }
        ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-16, 12); ctx.lineTo(-10, 8); ctx.lineTo(-16, 4); ctx.moveTo(16, 12); ctx.lineTo(10, 8); ctx.lineTo(16, 4); ctx.stroke();
        break;
      }
      case 'tornado': {
        ctx.strokeStyle = '#e8d6b4'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.ellipse(0, -16 + i * 9, 6 + i * 4.5, (6 + i * 4.5) * 0.38, 0, i * 1.3, i * 1.3 + 4.6);
          ctx.stroke();
        }
        ctx.fillStyle = '#ff8ac2';
        ctx.save(); ctx.translate(14, -18); ctx.rotate(0.6);
        ctx.beginPath(); ctx.ellipse(0, 0, 6, 2.4, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.restore();
        break;
      }
      case 'gale': {
        ctx.strokeStyle = '#ff8ac2'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(20, -14); ctx.quadraticCurveTo(-6, -16, -18, -6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(22, -2); ctx.quadraticCurveTo(-4, -4, -20, 6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(18, 10); ctx.quadraticCurveTo(-2, 8, -16, 16); ctx.stroke();
        ctx.fillStyle = '#ffd54a';
        ctx.save(); ctx.translate(14, 16); ctx.rotate(-0.5);
        ctx.beginPath(); ctx.ellipse(0, 0, 8, 3, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-20, -18); ctx.lineTo(-26, -14); ctx.lineTo(-20, -10); ctx.stroke();
        break;
      }
      /* ---- player-stats panel icons ---- */
      case 'regen': {
        // pork-chop-bun green cross + sparkles
        ctx.fillStyle = '#ff8ac2';
        ctx.beginPath(); ctx.arc(0, 4, 15, 0, TAU); ctx.fill(); ink(3);
        ctx.fillStyle = '#e8a33d';
        ctx.beginPath(); ctx.arc(0, 0, 13, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(13, 0); ctx.stroke();
        ctx.fillStyle = '#00e676';
        ctx.beginPath(); ctx.roundRect(-4.5, -24, 9, 24, 3); ctx.roundRect(-12, -16.5, 24, 9, 3); ctx.fill();
        ink(2.4);
        ctx.fillStyle = '#b8ffd9';
        ctx.beginPath(); ctx.arc(-19, -18, 2, 0, TAU); ctx.arc(19, -14, 2.4, 0, TAU); ctx.fill();
        break;
      }
      case 'hourglass': {
        ctx.fillStyle = 'rgba(253,246,227,0.25)';
        ctx.beginPath(); ctx.moveTo(-14, -20); ctx.lineTo(14, -20); ctx.lineTo(2, 0); ctx.lineTo(14, 20); ctx.lineTo(-14, 20); ctx.lineTo(-2, 0); ctx.closePath(); ctx.fill();
        ink(3);
        ctx.fillStyle = '#ffc400';
        ctx.beginPath(); ctx.moveTo(-9, -16); ctx.lineTo(9, -16); ctx.lineTo(0, -3); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-8, 17); ctx.lineTo(8, 17); ctx.lineTo(0, 6); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#ffc400'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, 12); ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath(); ctx.roundRect(-17, -24, 34, 5, 2.5); ctx.roundRect(-17, 19, 34, 5, 2.5); ctx.fill();
        break;
      }
      case 'crit': {
        // neon target reticle
        ctx.strokeStyle = INK; ctx.lineWidth = 6.5;
        ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.stroke();
        ctx.strokeStyle = '#ff2a85'; ctx.lineWidth = 3.4;
        ctx.save(); ctx.shadowColor = '#ff2a85'; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2 + 0.4;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * 19, Math.sin(a) * 19); ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 26); ctx.stroke();
        }
        ctx.fillStyle = '#ff2a85';
        ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
        break;
      }
      case 'critp': {
        // starburst crit + ×2
        ctx.fillStyle = '#ffd54a';
        ctx.beginPath();
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * TAU, r = i % 2 ? 9 : 22;
          const x = Math.cos(a) * r, y = Math.sin(a) * r;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.closePath(); ctx.fill(); ink(2.8);
        ctx.fillStyle = '#ff1744';
        ctx.font = '700 15px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('×2', 0, 1.5);
        break;
      }
      case 'armor': {
        // folded newspaper jacket
        ctx.fillStyle = '#d8d2c2';
        ctx.beginPath(); ctx.roundRect(-17, -19, 34, 38, 6); ctx.fill(); ink(3);
        ctx.fillStyle = '#bdb5a2';
        ctx.beginPath(); ctx.roundRect(-17, -19, 34, 12, [6, 6, 0, 0]); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-17, -7); ctx.lineTo(17, -7); ctx.stroke();
        ctx.strokeStyle = '#6d6552'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        for (const yy of [0, 6, 12]) { ctx.beginPath(); ctx.moveTo(-11, yy); ctx.lineTo(11, yy); ctx.stroke(); }
        ctx.fillStyle = '#ff1744';
        ctx.beginPath(); ctx.roundRect(-11, -16, 12, 5, 1.5); ctx.fill();
        break;
      }
      /* ---- late stat-panel icons (were blank) ---- */
      case 'aoe': {
        // expanding shockwave rings
        ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          ctx.save(); ctx.globalAlpha = 1 - i * 0.3;
          ctx.beginPath(); ctx.ellipse(0, 2, 7 + i * 8, (7 + i * 8) * 0.7, 0, 0, TAU); ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = '#ffc400';
        ctx.beginPath(); ctx.arc(0, 2, 4, 0, TAU); ctx.fill(); ink(2.4);
        break;
      }
      case 'proj': {
        // triple-shot fan
        ctx.strokeStyle = INK; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
        for (const dx of [-12, 0, 12]) {
          ctx.beginPath(); ctx.moveTo(dx * 0.4, 16); ctx.lineTo(dx, -14); ctx.stroke();
        }
        ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 2.6;
        for (const dx of [-12, 0, 12]) {
          ctx.beginPath(); ctx.moveTo(dx * 0.4, 16); ctx.lineTo(dx, -14); ctx.stroke();
        }
        ctx.fillStyle = '#ff2a85';
        for (const dx of [-12, 0, 12]) { ctx.beginPath(); ctx.arc(dx, -14, 3.4, 0, TAU); ctx.fill(); }
        break;
      }
      case 'pierce': {
        // arrow through a tile
        ctx.fillStyle = '#f7f3e8';
        ctx.beginPath(); ctx.roundRect(-9, -14, 18, 28, 4); ctx.fill(); ink(3);
        ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-20, 10); ctx.lineTo(16, -12); ctx.stroke();
        ctx.fillStyle = '#00e5ff';
        ctx.beginPath(); ctx.moveTo(22, -15); ctx.lineTo(8, -13); ctx.lineTo(17, -2); ctx.closePath(); ctx.fill();
        break;
      }
      case 'psize': {
        // oversized waffle disc with four outward scale arrows
        ctx.fillStyle = '#f0a830';
        ctx.beginPath(); ctx.arc(0, 0, 12, 0, TAU); ctx.fill(); ink(3);
        ctx.fillStyle = '#c07a16';
        for (const [dx, dy] of [[-4.6, -4.6], [0, -4.6], [4.6, -4.6], [-4.6, 0], [0, 0], [4.6, 0], [-4.6, 4.6], [0, 4.6], [4.6, 4.6]]) {
          if (dx * dx + dy * dy > 74) continue;
          ctx.beginPath(); ctx.arc(dx, dy, 1.7, 0, TAU); ctx.fill();
        }
        ctx.strokeStyle = '#ff2a85'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          const a = Math.PI / 4 + (i * Math.PI) / 2;
          const cx = Math.cos(a), cy = Math.sin(a);
          ctx.beginPath();
          ctx.moveTo(cx * 14.5, cy * 14.5);
          ctx.lineTo(cx * 21, cy * 21);
          ctx.stroke();
          // arrowhead
          ctx.fillStyle = '#ff2a85';
          ctx.beginPath();
          ctx.moveTo(cx * 24.5, cy * 24.5);
          ctx.lineTo(cx * 18 - cy * 3.4, cy * 18 + cx * 3.4);
          ctx.lineTo(cx * 18 + cy * 3.4, cy * 18 - cx * 3.4);
          ctx.closePath(); ctx.fill();
        }
        break;
      }
      case 'pspeed': {
        // supersonic bolt with speed lines
        ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (const yy of [-10, 0, 10]) {
          ctx.beginPath(); ctx.moveTo(-23, yy); ctx.lineTo(-9, yy); ctx.stroke();
        }
        ctx.fillStyle = '#ffd54a';
        ctx.beginPath();
        ctx.moveTo(23, 0); ctx.lineTo(-1, -11); ctx.lineTo(-1, -4); ctx.lineTo(-13, -4);
        ctx.lineTo(-13, 4); ctx.lineTo(-1, 4); ctx.lineTo(-1, 11);
        ctx.closePath(); ctx.fill(); ink(2.6);
        break;
      }
      case 'summon': {
        // hopping jiangshi recruit
        ctx.fillStyle = '#00e676';
        ctx.beginPath(); ctx.roundRect(-11, -8, 22, 24, 6); ctx.fill(); ink(3);
        ctx.fillStyle = '#f6cfa5';
        ctx.beginPath(); ctx.arc(0, -12, 9, 0, TAU); ctx.fill(); ink(2.8);
        ctx.fillStyle = INK;
        ctx.beginPath(); ctx.arc(-3.4, -13, 1.6, 0, TAU); ctx.arc(3.4, -13, 1.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffd54a';
        ctx.beginPath(); ctx.roundRect(-5, -2, 10, 8, 2); ctx.fill(); ink(2);
        break;
      }
      case 'xpgain': {
        // up-arrow + wisdom star
        ctx.fillStyle = '#00e676';
        ctx.beginPath();
        ctx.moveTo(0, -22); ctx.lineTo(14, -4); ctx.lineTo(6, -4); ctx.lineTo(6, 20);
        ctx.lineTo(-6, 20); ctx.lineTo(-6, -4); ctx.lineTo(-14, -4);
        ctx.closePath(); ctx.fill(); ink(3);
        ctx.fillStyle = '#ffd54a';
        ctx.save(); ctx.translate(14, 12);
        ctx.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 4 : 9; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.closePath(); ctx.fill(); ink(2);
        ctx.restore();
        break;
      }
      case 'droprate': {
        // coin shower + up-arrow
        ctx.fillStyle = '#ffb300';
        ctx.beginPath(); ctx.arc(-8, 10, 9, 0, TAU); ctx.fill(); ink(2.8);
        ctx.beginPath(); ctx.arc(9, 14, 7, 0, TAU); ctx.fill(); ink(2.6);
        ctx.fillStyle = '#e65100';
        ctx.beginPath(); ctx.arc(-10, 8, 1.4, 0, TAU); ctx.arc(-5, 8, 1.4, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(2, 2); ctx.lineTo(2, -16); ctx.moveTo(-4, -10); ctx.lineTo(2, -17); ctx.lineTo(8, -10); ctx.stroke();
        break;
      }
    }
    ctx.restore();
  },
};

export default UI;
