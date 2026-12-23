// Hàm máy chủ duy nhất trên Vercel. Dữ liệu lưu trong Upstash Redis (kết nối qua Vercel Marketplace).
import { Redis } from "@upstash/redis";
import { handle } from "../lib/core.mjs";

const redis = Redis.fromEnv();
const P = "o4:";
const store = {
  get: k => redis.get(P + k),
  set: (k, v) => redis.set(P + k, v),
  del: k => redis.del(P + k),
  mget: keys => keys.length ? redis.mget(...keys.map(k => P + k)) : [],
  sadd: (s, m) => redis.sadd(P + s, m),
  srem: (s, m) => redis.srem(P + s, m),
  smembers: s => redis.smembers(P + s),
  incr: async (k, ttl) => { const n = await redis.incr(P + k); if (n === 1) await redis.expire(P + k, ttl); return n }
};

export default {
  async fetch(request) {
    const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
    return handle(request, store, ip);
  }
};
