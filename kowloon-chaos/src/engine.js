/* ============================================================
   ENGINE — math, pooling, input, camera, arena constants
   ============================================================ */
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export function rollFractionalCount(value) {
  const whole = Math.floor(Math.max(0, value || 0));
  return whole + (Math.random() < value - whole ? 1 : 0);
}
export const pick = a => a[(Math.random() * a.length) | 0];
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const dist2 = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; };
export function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
export function fmtTime(s) { s = Math.max(0, s | 0); return String((s / 60) | 0).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
export function easeOutBack(t) { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }

/* Fixed-capacity object pool. get() returns null when saturated (drop spawn). */
export class Pool {
  constructor(factory, cap) { this.factory = factory; this.cap = cap; this.free = []; this.active = []; }
  get() {
    let o;
    if (this.free.length) o = this.free.pop();
    else if (this.active.length < this.cap) o = this.factory();
    else return null;
    this.active.push(o);
    return o;
  }
  sweep() {
    const a = this.active; let w = 0;
    for (let i = 0; i < a.length; i++) { const o = a[i]; if (o.alive) a[w++] = o; else this.free.push(o); }
    a.length = w;
  }
  clear() { for (const o of this.active) { o.alive = false; this.free.push(o); } this.active.length = 0; }
}

/* ---------------- Input ---------------- */
const PREVENT = new Set([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', 'tab', 'f3']);
export class Input {
  constructor(cv) {
    this.cv = cv; // game canvas — mouse skills only fire for clicks that land on it
    this.keys = new Set();
    this.pressedSet = new Set();
    this.mouse = { x: innerWidth / 2, y: innerHeight / 2, down: false };
    this.rdown = false;
    this.lpress = false;
    this.wheelDir = 0;
    addEventListener('wheel', e => { this.wheelDir = e.deltaY > 0 ? 1 : -1; }, { passive: true });
    addEventListener('keydown', e => {
      /* Typing in the arcade name plate (or any text field) must not feed
         the game input: no preventDefault theft, no phantom hotkeys. */
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const k = e.key === ' ' ? ' ' : e.key.toLowerCase();
      if (PREVENT.has(k)) e.preventDefault();
      if (!this.keys.has(k)) this.pressedSet.add(k);
      this.keys.add(k);
    });
    addEventListener('keyup', e => { this.keys.delete(e.key === ' ' ? ' ' : e.key.toLowerCase()); });
    addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; this.rdown = false; this.lpress = false; });
    addEventListener('mousemove', e => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; });
    addEventListener('mousedown', e => {
      const onCv = !this.cv || e.target === this.cv;
      if (e.button === 0) { this.mouse.down = true; if (onCv) this.lpress = true; }
      if (e.button === 2 && onCv) this.rdown = true;
    });
    addEventListener('mouseup', e => { if (e.button === 0) this.mouse.down = false; });
    addEventListener('contextmenu', e => e.preventDefault());
  }
  down(k) { return this.keys.has(k); }
  pressed(k) { return this.pressedSet.has(k); }
  moveAxis() {
    let x = 0, y = 0;
    if (this.down('a') || this.down('arrowleft')) x -= 1;
    if (this.down('d') || this.down('arrowright')) x += 1;
    if (this.down('w') || this.down('arrowup')) y -= 1;
    if (this.down('s') || this.down('arrowdown')) y += 1;
    if (x && y) { const s = Math.SQRT1_2; x *= s; y *= s; }
    return { x, y };
  }
  endFrame() { this.pressedSet.clear(); this.rdown = false; this.lpress = false; }
}

/* ---------------- Camera ---------------- */
export class Camera {
  constructor() { this.x = 0; this.y = 0; this.shx = 0; this.shy = 0; this.shake = 0; this.zoom = 1; this.punch = 0; }
  addShake(a) { this.shake = Math.min(26, Math.max(this.shake, a)); }
  addPunch(a) { this.punch = Math.min(0.16, Math.max(this.punch, a)); }
  update(dt, target, vw, vh) {
    const tx = clamp(target.x - vw / 2, 0, Math.max(0, ARENA.w - vw));
    const ty = clamp(target.y - vh / 2, 0, Math.max(0, ARENA.h - vh));
    const k = 1 - Math.exp(-9 * dt);
    this.x += (tx - this.x) * k; this.y += (ty - this.y) * k;
    this.shake *= Math.exp(-7.5 * dt);
    if (this.shake < 0.15) this.shake = 0;
    this.shx = rand(-1, 1) * this.shake; this.shy = rand(-1, 1) * this.shake;
    this.punch *= Math.exp(-8 * dt);
    this.zoom = 1 + this.punch;
  }
  snap(target, vw, vh) {
    this.x = clamp(target.x - vw / 2, 0, Math.max(0, ARENA.w - vw));
    this.y = clamp(target.y - vh / 2, 0, Math.max(0, ARENA.h - vh));
  }
}

export const ARENA = { w: 3600, h: 2700, m: 80 };

export function getViewBounds(G, margin = 0) {
  const { cam, vw, vh } = G;
  const zoom = cam.zoom || 1;
  const cx = cam.x + cam.shx + vw / 2;
  const cy = cam.y + cam.shy + vh / 2;
  const hw = vw / (2 * zoom), hh = vh / (2 * zoom);
  return { left: cx - hw - margin, right: cx + hw + margin, top: cy - hh - margin, bottom: cy + hh + margin };
}

export function inView(x, y, r, bounds) {
  return x + r >= bounds.left && x - r <= bounds.right && y + r >= bounds.top && y - r <= bounds.bottom;
}

/* Reusable broad phase for local enemy interactions. Enemies are registered
   in every cell overlapped by their bounding box, so queries only scan the
   exact region [x-r, x+r] × [y-r, y+r] with zero global maxRadius bloat.
   Candidates stay in original enemy-array order when `sorted` is true
   (default); callers that only need nearby foes pass `sorted = false`. */
export class EnemySpatialGrid {
  constructor(width, height, cellSize = 128) {
    this.cellSize = cellSize;
    this.invCell = 1 / cellSize;
    this.cols = Math.ceil(width / cellSize);
    this.rows = Math.ceil(height / cellSize);
    this.cells = Array.from({ length: this.cols * this.rows }, () => []);
    this.dirty = [];
    this.scratch = [];
    this.stamp = 0;
  }
  build(enemies) {
    const dirty = this.dirty;
    for (let i = 0; i < dirty.length; i++) dirty[i].length = 0;
    dirty.length = 0;
    const cols = this.cols, rows = this.rows, inv = this.invCell, cells = this.cells;
    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      if (enemy.hp <= 0) continue;
      enemy._gridOrder = i;
      const r = enemy.r || 0;
      const minX = clamp((enemy.x - r) * inv | 0, 0, cols - 1);
      const maxX = clamp((enemy.x + r) * inv | 0, 0, cols - 1);
      const minY = clamp((enemy.y - r) * inv | 0, 0, rows - 1);
      const maxY = clamp((enemy.y + r) * inv | 0, 0, rows - 1);
      for (let cy = minY; cy <= maxY; cy++) {
        const row = cy * cols;
        for (let cx = minX; cx <= maxX; cx++) {
          const cell = cells[row + cx];
          if (cell.length === 0) dirty.push(cell);
          cell.push(enemy);
        }
      }
    }
  }
  query(x, y, radius, sorted = true) {
    const cols = this.cols, rows = this.rows, inv = this.invCell, cells = this.cells;
    const minX = clamp(((x - radius) * inv) | 0, 0, cols - 1);
    const maxX = clamp(((x + radius) * inv) | 0, 0, cols - 1);
    const minY = clamp(((y - radius) * inv) | 0, 0, rows - 1);
    const maxY = clamp(((y + radius) * inv) | 0, 0, rows - 1);
    const candidates = this.scratch;
    candidates.length = 0;
    const stamp = (this.stamp = (this.stamp + 1) | 0) || (this.stamp = 1);
    for (let cy = minY; cy <= maxY; cy++) {
      const row = cy * cols;
      for (let cx = minX; cx <= maxX; cx++) {
        const cell = cells[row + cx];
        for (let i = 0; i < cell.length; i++) {
          const enemy = cell[i];
          if (enemy._gridStamp === stamp) continue;
          enemy._gridStamp = stamp;
          candidates.push(enemy);
        }
      }
    }
    if (sorted && candidates.length > 1) candidates.sort((a, b) => a._gridOrder - b._gridOrder);
    return candidates;
  }
}

export function enemyCandidates(G, x, y, radius, sorted = true) {
  return G.enemyGrid ? G.enemyGrid.query(x, y, radius, sorted) : G.enemies;
}

/* Squash-and-stretch spring (per entity). Impulse with kick(). */
export function makeSpring() { return { x: 1, y: 1, vx: 0, vy: 0 }; }
export function springStep(s, dt, k = 170, d = 13) {
  s.vx += (1 - s.x) * k * dt - s.vx * d * dt; s.x += s.vx * dt;
  s.vy += (1 - s.y) * k * dt - s.vy * d * dt; s.y += s.vy * dt;
}
export function springKick(s, ix, iy) { s.vx += ix; s.vy += iy; }