// Lõi máy chủ cho trang Ôn tập lớp 4 – không phụ thuộc nơi lưu dữ liệu.
// store cần có: get(k), set(k,v), del(k), mget(keys), sadd(set,m), srem(set,m), smembers(set), incr(k,ttlGiây)
import crypto from "node:crypto";

const MAX_BODY = 64 * 1024;
// Số câu của từng phần trong mỗi môn (phải khớp với trang). Máy chủ tự tính điểm, không tin điểm trình duyệt gửi lên.
export const SIZES = {"toan":[8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8],"tv":[8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6],"tin":[5,5,7,5,8,3,5,5,6,5,5,5,5,5,5,5,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5],"en":[8,9,11,10,8,8,8,6,9,5,10,5,5,5,5,10,10,5,10,5,5,10,5,10,5,5,10,9,10,5,5,10,5,8,10,7,10,9,10,9,10,8,10,8,10,10,10,8,10,9,10,12,10,7,10,10,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8],"kh":[15,9,14,22,12,11,12,10,6,5,5,6,5,5,6,5,6,5,5,6,5,6,5,5,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5],"ls":[14,7,12,13,6,5,5,6,5,5,6,5,6,5,5,6,5,6,5,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5],"cn":[6,8,4,3,3,19,5,5,5,5,5,6,5,6,5,6,5,6,5,6,5,6,5,6,5]};
export const LEVELS = [0, 60, 180, 340, 520, 720, 940, 1180, 1440, 1700];
const PETS = ["rong", "meo", "cun", "tho", "cut", "cu"];
const starsOf = (sc, n) => { const r = sc / n; return r >= .9 ? 3 : r >= .7 ? 2 : r >= .5 ? 1 : 0 };
function score(best) { let p = 0, g = 0; for (const s in SIZES) SIZES[s].forEach((n, k) => { const v = (best[s] || {})[k]; if (v != null) { const st = starsOf(v, n); p += st * 10; if (st) g++ } }); return { p, g } }
const lvOf = p => LEVELS.reduce((l, x, i) => p >= x ? i : l, 0);
// Điểm luyện tập hằng ngày: mỗi phần làm đạt từ 1 sao được +5 điểm, mỗi phần chỉ tính 1 lần/ngày, tối đa 6 phần (30 điểm)/ngày
export const XP_PER = 5, XP_MAX = 6, XP_START = "2026-12-29"; // chỉ tính từ ngày bắt đầu, không tính bù
function xpAdd(s, l) { if (l && l.q != null && l.n > 0 && l.ok / l.n >= .5 && vnDay(l.t) >= XP_START) { const d = vnDay(l.t), key = l.q + ":" + l.k, a = s.xpm[d] = s.xpm[d] || []; if (a.length < XP_MAX && !a.includes(key)) a.push(key) } }
function xpFill(s) { if (!s.xpm || typeof s.xpm !== "object") { s.xpm = {}; [...(s.log || [])].reverse().forEach(l => xpAdd(s, l)) } }
const xpOf = s => { xpFill(s); for (const d in s.xpm) if (d < XP_START) delete s.xpm[d]; return Object.values(s.xpm).reduce((n, a) => n + Math.min(XP_MAX, a.length), 0) * XP_PER };
function recalc(s) { const sc = score(s.best || {}); s.xp = xpOf(s); s.p = sc.p + s.xp; s.g = sc.g; s.lv = lvOf(s.p); return s }

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
const now = () => Date.now();
const sha = s => crypto.createHash("sha256").update(s).digest("hex");
const secret = () => process.env.APP_SECRET || sha("ontap4:" + (process.env.ADMIN_USER || "") + ":" + (process.env.ADMIN_PASS || ""));
const hmac = s => crypto.createHmac("sha256", secret()).update(s).digest("base64url");
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const cleanName = n => String(n || "").normalize("NFC").replace(/[\u0000-\u001f\u007f<>"'`]/g, "").replace(/\s+/g, " ").trim().slice(0, 30);
const idOf = n => sha("name:" + n.toLowerCase()).slice(0, 32);
const codeHash = (id, c, kind = "code") => sha(kind + ":" + id + ":" + c);
const sign = (kind, data, ttl) => { const p = Buffer.from(JSON.stringify({ k: kind, ...data, e: now() + ttl })).toString("base64url"); return p + "." + hmac(p); };
const verify = (tok, kind) => {
  if (typeof tok !== "string" || tok.length > 600) return null;
  const [p, s] = tok.split("."); if (!p || !s || !safeEq(hmac(p), s)) return null;
  try { const d = JSON.parse(Buffer.from(p, "base64url").toString()); return d.k === kind && d.e > now() ? d : null } catch { return null }
};
const bearer = req => (req.headers.get("authorization") || "").replace(/^Bearer /, "");
const vnDay = t => new Date(t + 7 * 36e5).toISOString().slice(0, 10);
const daysOf = s => [...new Set((s.log || []).map(l => vnDay(l.t)))].sort().reverse();
function streakOf(days) { const set = new Set(days); let n = 0, t = now(); if (!set.has(vnDay(t))) { t -= 864e5; if (!set.has(vnDay(t))) return 0 } while (set.has(vnDay(t))) { n++; t -= 864e5 } return n }

function cleanLog(l) {
  if (!l || typeof l !== "object") return null;
  const t = Number(l.t), ok = Number(l.ok), n = Number(l.n), d = Number(l.d);
  if (!(t > 1.7e12 && t < now() + 864e5) || !(n > 0 && n <= 300) || !(ok >= 0 && ok <= n) || !(d >= 0 && d < 864e5)) return null;
  const out = { t: Math.floor(t), s: String(l.s || "").replace(/[<>]/g, "").slice(0, 40), c: /^#[0-9a-f]{6}$/i.test(l.c) ? l.c : "#1e6fd9", p: String(l.p || "").replace(/[<>]/g, "").slice(0, 120), ok: Math.floor(ok), n: Math.floor(n), d: Math.floor(d) };
  const k = Number(l.k);
  if (SIZES[l.q] && Number.isInteger(k) && k >= 0 && k < SIZES[l.q].length && n === SIZES[l.q][k]) { out.q = l.q; out.k = k }
  return out;
}
// Nhân vật: p0 = số điểm lúc đổi sang mốc mới, để bạn đã đạt mốc cũ không bị mất nhân vật; heroes = các nhân vật đã mở
const first = s => { if (s && s.p0 == null) s.p0 = recalc(s).p || 0; return s };
const heroIds = a => (Array.isArray(a) ? a : []).filter(x => typeof x === "string" && /^[a-z]{1,6}\d?$/.test(x)).slice(0, 80);
// Câu làm sai: "môn:phần:câu" → thời điểm (dương = sai, âm = đã làm đúng lại); máy nào mới hơn thì lấy
function wrMerge(s, b) {
  const w = {}, add = o => { if (o && typeof o === "object" && !Array.isArray(o)) for (const k of Object.keys(o).slice(0, 800)) { const m = /^([a-z]{2,6}):(\d{1,3}):(\d{1,3})$/.exec(k), v = Math.floor(Number(o[k])), a = Math.abs(v); if (m && Object.hasOwn(SIZES, m[1]) && +m[3] < (SIZES[m[1]][+m[2]] || 0) && a > 1.7e12 && a < now() + 864e5 && a > Math.abs(w[k] || 0)) w[k] = v } };
  add(s.wr); add(b);
  s.wr = Object.fromEntries(Object.entries(w).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 400));
}
const pub = s => (recalc(first(s)), { name: s.name, best: s.best, xp: s.xp, xpm: s.xpm, lv: s.lv || 0, pet: s.pet || null, days: daysOf(s).slice(0, 400), hasPc: !!s.pc, p0: s.p0, heroes: heroIds(s.heroes), wr: s.wr || {} });
const stats = s => { recalc(s); const lg = s.log || [], d = daysOf(s); return { id: s.id, name: s.name, pet: s.pet || null, p: s.p || 0, g: s.g || 0, lv: s.lv || 0, st: streakOf(d), n: lg.length, days: d.length, sec: lg.reduce((a, l) => a + l.d, 0), last: lg[0] ? lg[0].t : null, created: s.created, hasPc: !!s.pc } };
const report = s => (recalc(s), { name: s.name, pet: s.pet || null, p: s.p || 0, g: s.g || 0, lv: s.lv || 0, st: streakOf(daysOf(s)), best: s.best || {}, days: daysOf(s), log: (s.log || []).slice(0, 300) });

async function limited(store, key, max) { return (Number(await store.get("rl:" + key)) || 0) >= max }
const fail = (store, key, ttl) => store.incr("rl:" + key, ttl);
const clearRl = (store, key) => store.del("rl:" + key);
const getS = (store, id) => store.get("s:" + id);
const putS = (store, s) => store.set("s:" + s.id, s);
async function allStudents(store) { const ids = await store.smembers("students"); return ids.length ? (await store.mget(ids.map(i => "s:" + i))).filter(Boolean) : [] }

export async function handle(req, store, ip = "unknown") {
  const url = new URL(req.url);
  const route = (url.searchParams.get("p") || url.pathname.replace(/^\/api\/?/, "")).replace(/^\/+|\/+$/g, "");
  let body = {};
  if (req.method === "POST") {
    const origin = req.headers.get("origin");
    if (origin && origin !== url.origin) return json({ error: "origin" }, 403);
    const txt = await req.text();
    if (txt.length > MAX_BODY) return json({ error: "too_large" }, 413);
    try { body = txt ? JSON.parse(txt) : {} } catch { return json({ error: "bad_json" }, 400) }
  }
  const W = 15 * 60; // cửa sổ khoá 15 phút

  try {
    if (route === "ping") return json({ online: true, admin: !!(process.env.ADMIN_USER && process.env.ADMIN_PASS) });

    // ---------- Học sinh ----------
    if (route === "login" && req.method === "POST") {
      const name = cleanName(body.name), code = String(body.code || "");
      if (!name || name.length < 2) return json({ error: "name" }, 400);
      if (!/^\d{4}$/.test(code)) return json({ error: "code" }, 400);
      const id = idOf(name);
      if (await limited(store, "ip:" + ip, 60) || await limited(store, "st:" + id, 6)) return json({ error: "locked" }, 429);
      let s = await getS(store, id), isNew = false;
      if (!s) {
        if (await limited(store, "new:" + ip, 100)) return json({ error: "too_many_new" }, 429);
        s = { id, name, ch: codeHash(id, code), v: 1, best: {}, lv: 0, p: 0, g: 0, log: [], pet: null, p0: 0, created: now() };
        await putS(store, s); await store.sadd("students", id); await fail(store, "new:" + ip, 3600); isNew = true;
      } else if (!safeEq(s.ch, codeHash(id, code))) {
        await fail(store, "st:" + id, W); await fail(store, "ip:" + ip, W);
        return json({ error: "wrong" }, 401);
      }
      await clearRl(store, "st:" + id);
      // Lần đăng nhập đầu (hoặc tài khoản chưa có mã phụ huynh): tự tạo mã phụ huynh 6 số, chỉ trả về một lần
      let pcode = null;
      if (!s.pc) { pcode = String(crypto.randomInt(100000, 1000000)); s.pc = codeHash(id, pcode, "parent"); s.pcv = (s.pcv || 0) + 1; await putS(store, s) }
      return json({ ok: true, isNew, id, pcode, token: sign("st", { id, v: s.v }, 60 * 864e5), data: pub(s) });
    }
    const student = async () => { const t = verify(bearer(req), "st"); if (!t) return null; const s = await getS(store, t.id); return s && s.v === t.v ? first(s) : null };
    if (route === "me") { const s = await student(); if (!s) return json({ error: "auth" }, 401); return json({ ok: true, id: s.id, data: pub(s) }) }
    if (route === "save" && req.method === "POST") {
      const s = await student(); if (!s) return json({ error: "auth" }, 401);
      const logs = (Array.isArray(body.logs) ? body.logs : []).slice(0, 50).map(cleanLog).filter(Boolean);
      const seen = new Set((s.log || []).map(l => l.t)), fresh = logs.filter(l => !seen.has(l.t));
      // Thành tích chỉ được ghi nhận từ các lượt làm bài thật
      xpFill(s);
      for (const l of fresh) if (l.q != null) { s.best[l.q] = s.best[l.q] || {}; s.best[l.q][l.k] = Math.max(s.best[l.q][l.k] || 0, l.ok); xpAdd(s, l) }
      s.log = [...fresh, ...(s.log || [])].sort((a, b) => b.t - a.t).slice(0, 1000);
      recalc(s);
      wrMerge(s, body.wr);
      if (PETS.includes(body.pet)) s.pet = body.pet;
      s.updated = now(); await putS(store, s);
      return json({ ok: true, data: pub(s) });
    }
    if (route === "pet" && req.method === "POST") {
      const s = await student(); if (!s) return json({ error: "auth" }, 401);
      if (!PETS.includes(body.pet)) return json({ error: "pet" }, 400);
      s.pet = body.pet; await putS(store, s); return json({ ok: true });
    }
    if (route === "hero" && req.method === "POST") {
      const s = await student(); if (!s) return json({ error: "auth" }, 401);
      s.heroes = [...new Set([...heroIds(s.heroes), ...heroIds(body.ids)])].slice(0, 80);
      await putS(store, s); return json({ ok: true });
    }
    if (route === "parentcode" && req.method === "POST") { // học sinh lấy mã cho bố mẹ (mã cũ hết hiệu lực)
      const s = await student(); if (!s) return json({ error: "auth" }, 401);
      const code = String(crypto.randomInt(100000, 1000000));
      s.pc = codeHash(s.id, code, "parent"); s.pcv = (s.pcv || 0) + 1; await putS(store, s);
      return json({ ok: true, code });
    }
    if (route === "leaderboard") {
      const rows = (await allStudents(store)).map(s => recalc(first(s))).filter(s => (s.p || 0) > 0).sort((a, b) => b.p - a.p || b.g - a.g || a.name.localeCompare(b.name, "vi")).slice(0, 10).map(s => ({ name: s.name, p: s.p, g: s.g, lv: s.lv || 0, pet: s.pet || null, st: streakOf(daysOf(s)), p0: s.p0 }));
      return json({ ok: true, rows });
    }

    // ---------- Phụ huynh (chỉ xem) ----------
    if (route === "parent/login" && req.method === "POST") {
      const name = cleanName(body.name), code = String(body.code || "");
      if (!name || !/^\d{6}$/.test(code)) return json({ error: "wrong" }, 400);
      const id = idOf(name);
      if (await limited(store, "ip:" + ip, 60) || await limited(store, "pl:" + id, 6)) return json({ error: "locked" }, 429);
      const s = await getS(store, id);
      if (!s || !s.pc || !safeEq(s.pc, codeHash(id, code, "parent"))) { await fail(store, "pl:" + id, W); await fail(store, "ip:" + ip, W); return json({ error: "wrong" }, 401) }
      await clearRl(store, "pl:" + id);
      return json({ ok: true, token: sign("ph", { id, pv: s.pcv }, 365 * 864e5), data: report(s) });
    }
    if (route === "parent/report" && req.method === "POST") {
      const t = verify(bearer(req), "ph"); if (!t) return json({ error: "auth" }, 401);
      const s = await getS(store, t.id); if (!s || s.pcv !== t.pv) return json({ error: "auth" }, 401);
      return json({ ok: true, data: report(s) });
    }

    // ---------- Quản trị (một tài khoản duy nhất, đặt bằng biến môi trường) ----------
    if (route === "admin/login" && req.method === "POST") {
      const U = process.env.ADMIN_USER, P = process.env.ADMIN_PASS;
      if (!U || !P || P.length < 10) return json({ error: "not_configured" }, 503);
      if (await limited(store, "adm:" + ip, 5)) return json({ error: "locked" }, 429);
      if (!(safeEq(String(body.user || "").trim().toLowerCase(), U.toLowerCase()) & safeEq(String(body.pass || ""), P))) { await fail(store, "adm:" + ip, W); return json({ error: "wrong" }, 401) }
      await clearRl(store, "adm:" + ip);
      return json({ ok: true, token: sign("adm", {}, 8 * 36e5) });
    }
    if (route.startsWith("admin/")) {
      if (!verify(bearer(req), "adm")) return json({ error: "auth" }, 401);
      if (route === "admin/students") return json({ ok: true, rows: (await allStudents(store)).map(stats).sort((a, b) => (b.last || 0) - (a.last || 0)) });
      if (req.method !== "POST") return json({ error: "method" }, 405);
      const id = String(body.id || "");
      if (!/^[0-9a-f]{32}$/.test(id)) return json({ error: "id" }, 400);
      const s = await getS(store, id); if (!s) return json({ error: "not_found" }, 404);
      if (route === "admin/student") return json({ ok: true, name: s.name, log: (s.log || []).slice(0, 300) });
      if (route === "admin/reset") { const code = String(crypto.randomInt(1000, 10000)); s.ch = codeHash(id, code); s.v = (s.v || 1) + 1; await putS(store, s); await clearRl(store, "st:" + id); return json({ ok: true, code }) }
      if (route === "admin/pcode") { const code = String(crypto.randomInt(100000, 1000000)); s.pc = codeHash(id, code, "parent"); s.pcv = (s.pcv || 0) + 1; await putS(store, s); await clearRl(store, "pl:" + id); return json({ ok: true, code }) }
      if (route === "admin/delete") { await store.del("s:" + id); await store.srem("students", id); await clearRl(store, "st:" + id); return json({ ok: true }) }
    }
    return json({ error: "not_found" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: "server" }, 500);
  }
}
