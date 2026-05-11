const rateLimit = require('express-rate-limit');

// ─── General API rate limiter ─────────────────────────────────────────────────
const apiLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 min
  max: parseInt(process.env.RATE_LIMIT_MAX) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' }
});

// ─── Strict limiter for auth endpoints ───────────────────────────────────────
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: parseInt(process.env.AUTH_RATE_LIMIT_MAX) || 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts, please try again in 15 minutes.' }
});

// ─── Lenient limiter for GPS location updates (drivers send every 5s) ────────
const locationLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 min
  max: 60,             // max 1 update/sec per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Location update rate limit exceeded.' }
});

module.exports = { apiLimiter, authLimiter, locationLimiter };