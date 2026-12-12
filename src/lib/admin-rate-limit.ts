import { isIP } from "node:net";
import { createHmac } from "node:crypto";
import { securityStoreCommand, SecurityStoreUnavailableError } from "@/src/lib/admin-security-store";

export const ADMIN_LOGIN_BUCKET_CAPACITY = 5;
export const ADMIN_LOGIN_REFILL_INTERVAL_MS = 30_000;

const TOKEN_BUCKET_SCRIPT = `
local capacity = tonumber(ARGV[1])
local refill_ms = tonumber(ARGV[2])
local time = redis.call("TIME")
local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)
local values = redis.call("HMGET", KEYS[1], "tokens", "updated_at")
local tokens = tonumber(values[1])
local updated_at = tonumber(values[2])

if tokens == nil or updated_at == nil then
  tokens = capacity
  updated_at = now
end

if now > updated_at then
  local refill = math.floor((now - updated_at) / refill_ms)
  if refill > 0 then
    tokens = math.min(capacity, tokens + refill)
    updated_at = updated_at + (refill * refill_ms)
  end
end

if tokens < 1 then
  local retry_after = math.max(1, math.ceil((refill_ms - (now - updated_at)) / 1000))
  return { 0, retry_after, 0 }
end

tokens = tokens - 1
redis.call("HSET", KEYS[1], "tokens", tokens, "updated_at", updated_at)
redis.call("PEXPIRE", KEYS[1], capacity * refill_ms * 2)
return { 1, 0, tokens }
`;

export type LoginRateLimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

type RedisCommand = (command: Array<string | number>) => Promise<unknown>;

function clientIp(request: Request): string | null {
  // Vercel overwrites these platform headers. In local development all clients
  // share one bucket; production with an unknown source address fails closed.
  const forwarded = request.headers.get("x-vercel-forwarded-for") ?? request.headers.get("x-forwarded-for");
  if (!forwarded) return process.env.NODE_ENV === "production" ? null : "local-development";
  const address = forwarded.split(",", 1)[0].trim();
  return isIP(address) ? address : null;
}

export function createAdminLoginRateLimiter(command: RedisCommand = securityStoreCommand) {
  return async (address: string, sessionSecret: string): Promise<LoginRateLimitResult> => {
    const addressDigest = createHmac("sha256", sessionSecret)
      .update(`saffready-admin-login:${address}`)
      .digest("hex");
    const key = `saffready:security:v1:login:${addressDigest}`;
    const result = await command([
      "EVAL",
      TOKEN_BUCKET_SCRIPT,
      1,
      key,
      ADMIN_LOGIN_BUCKET_CAPACITY,
      ADMIN_LOGIN_REFILL_INTERVAL_MS,
    ]);

    if (!Array.isArray(result) || result.length < 2) throw new SecurityStoreUnavailableError();
    const allowed = Number(result[0]);
    const retryAfterSeconds = Number(result[1]);
    if ((allowed !== 0 && allowed !== 1) || !Number.isFinite(retryAfterSeconds) || retryAfterSeconds < 0) {
      throw new SecurityStoreUnavailableError();
    }
    return { allowed: allowed === 1, retryAfterSeconds: Math.max(0, Math.ceil(retryAfterSeconds)) };
  };
}

const limitLogin = createAdminLoginRateLimiter();

export async function checkAdminLoginRateLimit(request: Request): Promise<LoginRateLimitResult> {
  const address = clientIp(request);
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!address || !secret || secret.length < 32) throw new SecurityStoreUnavailableError();
  return limitLogin(address, secret);
}
