// Máy chủ API cho trang Ôn tập lớp 4 – chạy trên Netlify Functions, lưu dữ liệu bằng Netlify Blobs.
// Biến môi trường cần đặt trên Netlify: ADMIN_USER, ADMIN_PASS (ít nhất 10 kí tự). Tuỳ chọn: APP_SECRET.
import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";

export const config = { path: "/api/*" };

const MAX_BODY = 64 * 1024;
// Số câu của từng phần trong mỗi môn (phải khớp với trang). Máy chủ tự tính điểm, không tin điểm do trình duyệt gửi lên.
const SIZES = {"tin":[5,5,7,5,8,3,5,5,6],"en":[8,9,11,10,8,8,8,6,9,5,10,5,5,5,5,10,10,5,10,5,5,10,5,10,5,5,10,9,10,5,5,10,5],"kh":[15,9,14,22,12,11,12,10],"ls":[14,7,12,13],"cn":[6,8,4,3,3,19]};
const starsOf = (sc, n) => { const r = sc / n; return r >= .9 ? 3 : r >= .7 ? 2 : r >= .5 ? 1 : 0 };
function score(best) { let p = 0, g = 0; for (const s in SIZES) SIZES[s].forEach((n, k) => { const v = (best[s] || {})[k]; if (v != null) { const st = starsOf(v, n); p += st * 10; if (st) g++ } }); return { p, g } }
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
const now = () => Date.now();
const sha = s => crypto.createHash("sha256").update(s).digest("hex");
const secret = () => process.env.APP_SECRET || sha("ontap4:" + (process.env.ADMIN_USER || "") + ":" + (process.env.ADMIN_PASS || ""));
const hmac = s => crypto.createHmac("sha256", secret()).update(s).digest("base64url");
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const cleanName = n => String(n || "").normalize("NFC").replace(/[\u0000-\u001f\u007f<>"'`]/g, "").replace(/\s+/g, " ").trim().slice(0, 30);
const idOf = n => sha("name:" + n.toLowerCase()).slice(0, 32);
const codeHash = (id, c) => sha("code:" + id + ":" + c);
const sign = (kind, data, ttl) => { const p = Buffer.from(JSON.stringify({ k: kind, ...data, e: now() + ttl })).toString("base64url"); return p + "." + hmac(p); };
const verify = (tok, kind) => {
  if (typeof tok !== "string" || tok.length > 600) return null;
  const [p, s] = tok.split("."); if (!p || !s || !safeEq(hmac(p), s)) return null;
  try { const d = JSON.parse(Buffer.from(p, "base64url").toString()); return d.k === kind && d.e > now() ? d : null } catch { return null }
};
const bearer = req => (req.headers.get("authorization") || "").replace(/^Bearer /, "");

// Giới hạn số lần thử sai (chống dò mã)
async function limited(store, key, max, winMs) {
  const r = (await store.get("rl/" + key, { type: "json" })) || { n: 0, t: now() };
  if (now() - r.t > winMs) return false;
  return r.n >= max;
}
async function fail(store, key, winMs) {
  let r = (await store.get("rl/" + key, { type: "json" })) || { n: 0, t: now() };
  if (now() - r.t > winMs) r = { n: 0, t: now() };
  r.n++; await store.setJSON("rl/" + key, r);
}
const clearRl = (store, key) => store.delete("rl/" + key);

function cleanLog(l) {
  if (!l || typeof l !== "object") return null;
  const t = Number(l.t), ok = Number(l.ok), n = Number(l.n), d = Number(l.d);
  if (!(t > 1.7e12 && t < now() + 864e5) || !(n > 0 && n <= 300) || !(ok >= 0 && ok <= n) || !(d >= 0 && d < 864e5)) return null;
  const out = { t: Math.floor(t), s: String(l.s || "").replace(/[<>]/g, "").slice(0, 40), c: /^#[0-9a-f]{6}$/i.test(l.c) ? l.c : "#1e6fd9", p: String(l.p || "").replace(/[<>]/g, "").slice(0, 120), ok: Math.floor(ok), n: Math.floor(n), d: Math.floor(d) };
  // Lượt làm trọn một phần: ghi kèm môn (q) và số thứ tự phần (k) để máy chủ tự cập nhật thành tích
  const k = Number(l.k);
  if (SIZES[l.q] && Number.isInteger(k) && k >= 0 && k < SIZES[l.q].length && n === SIZES[l.q][k]) { out.q = l.q; out.k = k }
  return out;
}
// Ngày theo giờ Việt Nam (UTC+7) để tính chuỗi ngày học liên tiếp
const vnDay = t => new Date(t + 7 * 36e5).toISOString().slice(0, 10);
const daysOf = s => [...new Set((s.log || []).map(l => vnDay(l.t)))].sort().reverse();
function streakOf(days) {
  const set = new Set(days); let n = 0, t = now();
  if (!set.has(vnDay(t))) { t -= 864e5; if (!set.has(vnDay(t))) return 0 }
  while (set.has(vnDay(t))) { n++; t -= 864e5 }
  return n;
}
const pub = s => ({ name: s.name, best: s.best, lv: s.lv || 0, days: daysOf(s).slice(0, 400) });
const stats = s => { const lg = s.log || []; return { id: s.id, name: s.name, p: s.p || 0, g: s.g || 0, st: streakOf(daysOf(s)), n: lg.length, days: new Set(lg.map(l => new Date(l.t + 7 * 36e5).toISOString().slice(0, 10))).size, sec: lg.reduce((a, l) => a + l.d, 0), last: lg[0] ? lg[0].t : null, created: s.created } };
async function allStudents(store) {
  const { blobs } = await store.list({ prefix: "s/" });
  const res = await Promise.all(blobs.map(b => store.get(b.key, { type: "json" })));
  return res.filter(Boolean);
}

export default async (req, context) => {
  const url = new URL(req.url);
  const route = url.pathname.replace(/^\/api\/?/, "");
  const store = getStore({ name: "ontap4", consistency: "strong" });
  const ip = (context && context.ip) || req.headers.get("x-nf-client-connection-ip") || "unknown";

  let body = {};
  if (req.method === "POST") {
    const origin = req.headers.get("origin");
    if (origin && origin !== url.origin) return json({ error: "origin" }, 403);
    const txt = await req.text();
    if (txt.length > MAX_BODY) return json({ error: "too_large" }, 413);
    try { body = txt ? JSON.parse(txt) : {} } catch { return json({ error: "bad_json" }, 400) }
  }

  try {
    if (route === "ping") return json({ online: true, admin: !!(process.env.ADMIN_USER && process.env.ADMIN_PASS) });

    // ---- Học sinh ----
    if (route === "login" && req.method === "POST") {
      const name = cleanName(body.name), code = String(body.code || "");
      if (!name || name.length < 2) return json({ error: "name" }, 400);
      if (!/^\d{4}$/.test(code)) return json({ error: "code" }, 400);
      const id = idOf(name);
      if (await limited(store, "ip/" + ip, 60, 15 * 6e4) || await limited(store, "st/" + id, 6, 15 * 6e4)) return json({ error: "locked" }, 429);
      let s = await store.get("s/" + id, { type: "json" }), isNew = false;
      if (!s) {
        if (await limited(store, "new/" + ip, 100, 60 * 6e4)) return json({ error: "too_many_new" }, 429);
        s = { id, name, ch: codeHash(id, code), v: 1, best: {}, lv: 0, p: 0, g: 0, log: [], created: now() };
        await store.setJSON("s/" + id, s); await fail(store, "new/" + ip, 60 * 6e4); isNew = true;
      } else if (!safeEq(s.ch, codeHash(id, code))) {
        await fail(store, "st/" + id, 15 * 6e4); await fail(store, "ip/" + ip, 15 * 6e4);
        return json({ error: "wrong" }, 401);
      }
      await clearRl(store, "st/" + id);
      return json({ ok: true, isNew, id, token: sign("st", { id, v: s.v }, 60 * 864e5), data: pub(s) });
    }
    if (route === "me") {
      const t = verify(bearer(req), "st"); if (!t) return json({ error: "auth" }, 401);
      const s = await store.get("s/" + t.id, { type: "json" }); if (!s || s.v !== t.v) return json({ error: "auth" }, 401);
      return json({ ok: true, id: s.id, data: pub(s) });
    }
    if (route === "save" && req.method === "POST") {
      const t = verify(bearer(req), "st"); if (!t) return json({ error: "auth" }, 401);
      const s = await store.get("s/" + t.id, { type: "json" }); if (!s || s.v !== t.v) return json({ error: "auth" }, 401);
      const logs = (Array.isArray(body.logs) ? body.logs : []).slice(0, 50).map(cleanLog).filter(Boolean);
      const seen = new Set((s.log || []).map(l => l.t));
      const fresh = logs.filter(l => !seen.has(l.t));
      // Thành tích chỉ được ghi nhận từ các lượt làm bài thật (không nhận điểm tự khai báo)
      for (const l of fresh) if (l.q != null) { s.best[l.q] = s.best[l.q] || {}; s.best[l.q][l.k] = Math.max(s.best[l.q][l.k] || 0, l.ok) }
      s.log = [...fresh, ...(s.log || [])].sort((a, b) => b.t - a.t).slice(0, 1000);
      const sc = score(s.best); s.p = sc.p; s.g = sc.g;
      s.lv = sc.p >= 1200 ? 4 : sc.p >= 600 ? 3 : sc.p >= 200 ? 2 : sc.p >= 30 ? 1 : 0;
      s.updated = now();
      await store.setJSON("s/" + s.id, s);
      return json({ ok: true, data: pub(s) });
    }
    if (route === "leaderboard") {
      const rows = (await allStudents(store)).filter(s => (s.p || 0) > 0).sort((a, b) => b.p - a.p || b.g - a.g || a.name.localeCompare(b.name, "vi")).slice(0, 10).map(s => ({ name: s.name, p: s.p, g: s.g, st: streakOf(daysOf(s)) }));
      return json({ ok: true, rows });
    }

    // ---- Quản trị (một tài khoản duy nhất, đặt bằng biến môi trường) ----
    if (route === "admin/login" && req.method === "POST") {
      const U = process.env.ADMIN_USER, P = process.env.ADMIN_PASS;
      if (!U || !P || P.length < 10) return json({ error: "not_configured" }, 503);
      if (await limited(store, "adm/" + ip, 5, 15 * 6e4)) return json({ error: "locked" }, 429);
      if (!(safeEq(String(body.user || "").trim().toLowerCase(), U.toLowerCase()) & safeEq(String(body.pass || ""), P))) {
        await fail(store, "adm/" + ip, 15 * 6e4); return json({ error: "wrong" }, 401);
      }
      await clearRl(store, "adm/" + ip);
      return json({ ok: true, token: sign("adm", {}, 8 * 36e5) });
    }
    if (route.startsWith("admin/")) {
      if (!verify(bearer(req), "adm")) return json({ error: "auth" }, 401);
      if (route === "admin/students") return json({ ok: true, rows: (await allStudents(store)).map(stats).sort((a, b) => (b.last || 0) - (a.last || 0)) });
      const id = String(url.searchParams.get("id") || body.id || "");
      if (!/^[0-9a-f]{32}$/.test(id)) return json({ error: "id" }, 400);
      const s = await store.get("s/" + id, { type: "json" }); if (!s) return json({ error: "not_found" }, 404);
      if (route === "admin/student") return json({ ok: true, name: s.name, log: s.log || [] });
      if (route === "admin/reset" && req.method === "POST") {
        const code = String(crypto.randomInt(1000, 10000));
        s.ch = codeHash(id, code); s.v = (s.v || 1) + 1; await store.setJSON("s/" + id, s); await clearRl(store, "st/" + id);
        return json({ ok: true, code });
      }
      if (route === "admin/delete" && req.method === "POST") { await store.delete("s/" + id); await clearRl(store, "st/" + id); return json({ ok: true }) }
    }
    return json({ error: "not_found" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: "server" }, 500);
  }
};
