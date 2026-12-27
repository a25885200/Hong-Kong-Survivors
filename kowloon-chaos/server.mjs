/* ============================================================
   KOWLOON CHAOS · 九龍大亂鬥 — zero-dependency dev server
   + server-side JSON leaderboard API.

   Static files  → everything under the project root (index.html,
                   styles.css, src/*.js …).
   GET  /api/leaderboard → top-100 runs, survival time desc,
                   kills desc as the tie-breaker.
   POST /api/leaderboard → validated run submission. The store is
                   flushed through a sequential write queue with
                   atomic writes (temp file → rename), so two
                   simultaneous deaths can never corrupt the JSON.
   ============================================================ */
import http from 'node:http';
import { createReadStream, statSync, existsSync, mkdirSync, renameSync } from 'node:fs';
import { readFile, writeFile, rename as frename, mkdir } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { randomUUID } from 'node:crypto';

const ROOT = process.cwd();
const PORT = process.env.PORT || 8765;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

/* ---------------- leaderboard store ---------------- */
const DATA_DIR = join(ROOT, 'data');
const DATA_FILE = join(DATA_DIR, 'leaderboard.json');
const TOP_N = 100;
const NAME_MAX = 255;
const BODY_LIMIT = 64 * 1024; // 64 KB is generous for a 255-char name + telemetry
const DEFAULT_NAME = '無名街霸';
/* Weapon ids mirrored from src/weapons.js — the only legal payloads.
   Kept server-side so the store can never hold junk icon ids. */
const VALID_WEAPONS = new Set(['cleaver', 'waffle', 'fan', 'mahjong', 'slipper', 'stool', 'oxc', 'bottle', 'duster']);

/** Rank order: survival time desc → kills desc → createdAt asc
 *  (the earlier run wins an exact tie, keeping ranks stable). */
function sortEntries(list) {
  return [...list].sort((a, b) =>
    b.survivalSeconds - a.survivalSeconds ||
    b.kills - a.kills ||
    (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));
}

/* In-memory mirror — the file is the durable copy, this is the hot path.
   Re-synced from disk on boot; every mutation flows through the queue. */
let entries = [];

/* Sequential write queue: each flush snapshots the CURRENT list and writes
   it atomically (tmp file → rename on the same volume). Chained promises
   guarantee two concurrent POSTs serialize — no interleaved writes, no
   torn JSON, and a crash mid-write leaves the previous good file intact. */
let writeChain = Promise.resolve();
let writeSeq = 0;

function enqueueWrite() {
  writeChain = writeChain.then(flush).catch(err => {
    console.error('[leaderboard] write failed:', err.message);
  });
  return writeChain;
}

async function flush() {
  const snapshot = JSON.stringify(sortEntries(entries), null, 2) + '\n';
  const tmp = join(DATA_DIR, `leaderboard.json.${process.pid}.${++writeSeq}.tmp`);
  await writeFile(tmp, snapshot, 'utf8');
  await frename(tmp, DATA_FILE); // atomic replace — readers see old or new, never partial
}

/* Startup init: create data/ + leaderboard.json ([]) when missing.
   A corrupt or non-array file is quarantined beside the store instead of
   crashing the server — scores survive every restart. */
async function initStore() {
  await mkdir(DATA_DIR, { recursive: true });
  if (!existsSync(DATA_FILE)) {
    await writeFile(DATA_FILE, '[]\n', 'utf8');
    console.log('[leaderboard] initialized empty store →', DATA_FILE);
    return;
  }
  try {
    const raw = await readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('not an array');
    entries = parsed.filter(e => e && typeof e === 'object' && typeof e.id === 'string');
    console.log(`[leaderboard] loaded ${entries.length} run(s) from disk`);
  } catch (err) {
    const bad = `${DATA_FILE}.corrupt.${Date.now()}`;
    try { renameSync(DATA_FILE, bad); } catch { /* best effort */ }
    entries = [];
    await writeFile(DATA_FILE, '[]\n', 'utf8');
    console.warn(`[leaderboard] store unreadable (${err.message}) — quarantined to ${bad}`);
  }
}

/* ---------------- payload validation & sanitization ---------------- */
function toInt(v, min, max, dflt) {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return dflt;
  return Math.min(max, Math.max(min, Math.floor(n)));
}

/** Free-form Unicode name: strip control characters, trim, cap at 255
 *  code points (surrogate-pair safe). Blank → the street default. */
function sanitizeName(raw) {
  if (typeof raw !== 'string') return DEFAULT_NAME;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F-\u009F]/g, '').trim();
  if (!cleaned) return DEFAULT_NAME;
  return [...cleaned].slice(0, NAME_MAX).join('');
}

/** "14m 32s" — minutes + zero-padded seconds, the table's MINS column. */
function fmtMins(s) {
  return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
}

/** Allowlist every field of an incoming run payload. Unknown keys die here;
 *  bad types clamp to sane defaults; weapons are filtered to the real
 *  roster, deduped and capped at the 4-slot belt. */
function sanitizeEntry(src) {
  const body = src && typeof src === 'object' && !Array.isArray(src) ? src : {};
  const weapons = (Array.isArray(body.weapons) ? body.weapons : [])
    .filter(w => typeof w === 'string' && VALID_WEAPONS.has(w))
    .filter((w, i, a) => a.indexOf(w) === i)
    .slice(0, 4);
  const survivalSeconds = toInt(body.survivalSeconds, 0, 60 * 60 * 24 * 30, 0);
  return {
    id: randomUUID(),
    name: sanitizeName(body.name),
    survivalSeconds,
    minsFormatted: fmtMins(survivalSeconds),
    weapons,
    kills: toInt(body.kills, 0, 10000000, 0),
    level: toInt(body.level, 1, 9999, 1),
    bossKills: toInt(body.bossKills, 0, 100000, 0),
    createdAt: new Date().toISOString(),
  };
}

/* ---------------- HTTP helpers ---------------- */
function sendJson(res, code, obj) {
  const buf = Buffer.from(JSON.stringify(obj));
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': buf.length,
    'cache-control': 'no-store',
    'access-control-allow-origin': '*',
  });
  res.end(buf);
}

function readBody(req) {
  return new Promise(resolve => {
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > BODY_LIMIT) { resolve({ error: 413, message: 'payload too large' }); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve({ body: Buffer.concat(chunks).toString('utf8') }));
    req.on('error', () => resolve({ error: 400, message: 'request read error' }));
  });
}

/* ---------------- API routes ---------------- */
function getBoard(res) {
  const sorted = sortEntries(entries);
  sendJson(res, 200, { ok: true, total: sorted.length, entries: sorted.slice(0, TOP_N) });
}

async function submitRun(req, res) {
  const { body, error, message } = await readBody(req);
  if (error) return sendJson(res, error, { ok: false, error: message });
  let parsed;
  try { parsed = JSON.parse(body); }
  catch { return sendJson(res, 400, { ok: false, error: 'invalid JSON body' }); }

  const entry = sanitizeEntry(parsed);
  entries.push(entry);
  // Rank is measured against the FULL sorted list, then the store is
  // trimmed to the top 100 — a rank-137 run still reports its rank.
  const ranked = sortEntries(entries);
  const rank = ranked.findIndex(e => e.id === entry.id) + 1;
  entries = ranked.slice(0, TOP_N);
  // The response board is the SAME snapshot the rank was measured
  // against — under concurrent submits, rank and board position can
  // never disagree (later runs may enter the store after this reply).
  const board = ranked.slice(0, TOP_N);

  await enqueueWrite();
  sendJson(res, 200, { ok: true, entry, rank, total: entries.length, entries: board });
}

/* ---------------- server ---------------- */
const server = http.createServer((req, res) => {
  const rawUrl = req.url || '/';
  const qi = rawUrl.indexOf('?');
  let pathname;
  try { pathname = decodeURIComponent(qi >= 0 ? rawUrl.slice(0, qi) : rawUrl); }
  catch { pathname = qi >= 0 ? rawUrl.slice(0, qi) : rawUrl; } // malformed % escape
  if (pathname === '/') pathname = '/index.html';

  /* ---- REST API ---- */
  if (pathname === '/api/leaderboard') {
    if (req.method === 'GET') return getBoard(res);
    if (req.method === 'POST') {
      submitRun(req, res).catch(err => {
        console.error('[leaderboard] submit failed:', err);
        if (!res.headersSent) sendJson(res, 500, { ok: false, error: 'internal error' });
        else res.end();
      });
      return;
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, POST, OPTIONS',
        'access-control-allow-headers': 'content-type',
      });
      return res.end();
    }
    return sendJson(res, 405, { ok: false, error: 'method not allowed' });
  }
  if (pathname.startsWith('/api/')) return sendJson(res, 404, { ok: false, error: 'unknown api route' });
  if (pathname.startsWith('/data/')) { res.writeHead(404).end('404'); return; } // the store is API-only

  /* ---- static files ---- */
  const f = join(ROOT, pathname);
  if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  let st;
  try { st = statSync(f); } catch { res.writeHead(404, { 'content-type': 'text/plain' }).end('404'); return; }
  res.writeHead(200, {
    'content-type': MIME[extname(f)] || 'application/octet-stream',
    'content-length': st.size,
    'cache-control': 'no-cache',
  });
  const stream = createReadStream(f);
  stream.on('error', () => res.destroy()); // client abort mid-stream — never throw
  stream.pipe(res);
});

initStore().then(() => {
  server.listen(PORT, () => console.log(`九龍大亂鬥 Kowloon Chaos → http://127.0.0.1:${PORT}`));
});