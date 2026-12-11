const requestsByIp = new Map();
const windowMs = 60_000;
const maxRequests = 100;

export function rateLimit(req, res, next) {
  const now = Date.now();
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const recent = (requestsByIp.get(ip) || []).filter((timestamp) => now - timestamp < windowMs);
  if (recent.length >= maxRequests) {
    return res.status(429).json({ detail: "Too many requests. Please try again later." });
  }
  recent.push(now);
  requestsByIp.set(ip, recent);
  return next();
}

const cleanupTimer = setInterval(() => {
  const cutoff = Date.now() - windowMs;
  for (const [ip, timestamps] of requestsByIp) {
    const recent = timestamps.filter((timestamp) => timestamp > cutoff);
    if (recent.length) requestsByIp.set(ip, recent);
    else requestsByIp.delete(ip);
  }
}, 300_000);
cleanupTimer.unref();
