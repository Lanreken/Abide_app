const hostPortPattern = /^(?:\[[0-9a-f:]+\]|[a-z0-9.-]+):\d+(?:\/\d+)?$/i;

function isEnabled(value) {
  return ["1", "true", "yes"].includes(String(value || "").toLowerCase());
}

export function resolveRedisUrl(value, tls = false) {
  const url = String(value || "").trim();
  if (!url) throw new Error("REDIS_URL must be set to a Redis URL or host:port");

  if (/^rediss?:\/\//i.test(url)) {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      throw new Error("Invalid REDIS_URL; expected a valid redis:// or rediss:// URL");
    }
    if (!parsed.hostname) {
      throw new Error("Invalid REDIS_URL; the Redis URL must include a hostname");
    }
    return url;
  }

  if (hostPortPattern.test(url)) {
    return `${isEnabled(tls) ? "rediss" : "redis"}://${url}`;
  }

  throw new Error("Invalid REDIS_URL; use redis:// or rediss://, or provide a bare host:port");
}

export function resolveRedisOptions({
  url,
  tls,
  username,
  password
}) {
  const resolvedUrl = resolveRedisUrl(url || "redis://localhost:6379", tls);
  const parsed = new URL(resolvedUrl);
  const options = { url: resolvedUrl };

  if (!parsed.username && username) options.username = username;
  if (!parsed.password && password) options.password = password;

  return options;
}
