'use strict';

// ============================================================
//  Mini Profile App — Backend API
//  Stack : Node.js + Express + express-session + cookie-parser
// ============================================================

const express    = require('express');
const session    = require('express-session');
const cookieParser = require('cookie-parser');

const app  = express();
const PORT = process.env.PORT || 3000;

// ──────────────────────────────────────────────────────────────
// 1. CORE MIDDLEWARE
// ──────────────────────────────────────────────────────────────

// Parse JSON body  (Content-Type: application/json)
app.use(express.json());

// Parse URL-encoded body  (Content-Type: application/x-www-form-urlencoded)
app.use(express.urlencoded({ extended: true }));

// Cookie parser — must come BEFORE session middleware
app.use(cookieParser());

// Session middleware
app.use(
  session({
    secret          : process.env.SESSION_SECRET || 'mini_profile_super_secret_key_2024!',
    resave          : false,          // Do NOT re-save session if unmodified
    saveUninitialized: false,         // Do NOT save empty sessions
    cookie          : {
      httpOnly: true,                 // Prevent JS access to session cookie
      secure  : process.env.NODE_ENV === 'production', // HTTPS only in prod
      maxAge  : 24 * 60 * 60 * 1000  // Session cookie lives 24 h
    }
  })
);

// ──────────────────────────────────────────────────────────────
// 2. AUTHENTICATION MIDDLEWARE (reusable guard)
// ──────────────────────────────────────────────────────────────

/**
 * requireAuth — blocks any request that has no active session username.
 * Attach to any route that needs protection.
 */
function requireAuth(req, res, next) {
  if (!req.session || !req.session.username) {
    return res.status(401).json({
      success: false,
      error  : 'Unauthorized',
      message: 'Bạn cần đăng nhập để truy cập tài nguyên này.'
    });
  }
  next();
}

// ──────────────────────────────────────────────────────────────
// 3. ROUTES
// ──────────────────────────────────────────────────────────────

// [1] GET /  — Home: check theme cookie + login session
app.get('/', (req, res) => {
  // Read 'theme' cookie; default to 'light' if absent
  const theme = req.cookies.theme || 'light';

  if (!req.session.username) {
    return res.status(200).json({
      title  : 'Mini Profile App',
      theme,
      message: 'Bạn chưa đăng nhập.'
    });
  }

  return res.status(200).json({
    title  : 'Mini Profile App',
    theme,
    message: `Xin chào, ${req.session.username}!`
  });
});

// ──────────────────────────────────────────────────────────────

// [2] GET /set-theme/:theme — Set theme cookie (light | dark only)
app.get('/set-theme/:theme', (req, res) => {
  const { theme } = req.params;

  // Strict whitelist validation
  const ALLOWED_THEMES = ['light', 'dark'];
  if (!ALLOWED_THEMES.includes(theme)) {
    return res.status(400).json({
      success: false,
      error  : 'Bad Request',
      message: `Theme không hợp lệ. Chỉ chấp nhận: ${ALLOWED_THEMES.join(', ')}.`
    });
  }

  // Set cookie — maxAge is in milliseconds (10 minutes = 600 000 ms)
  res.cookie('theme', theme, {
    maxAge  : 600_000,   // 10 minutes exactly
    httpOnly: false,     // Frontend may read this to apply styling
    sameSite: 'lax'
  });

  return res.status(200).json({
    success: true,
    message: `Đổi theme thành công. Theme hiện tại: "${theme}".`,
    theme
  });
});

// ──────────────────────────────────────────────────────────────

// [3] POST /login — Create session for user
app.post('/login', (req, res) => {
  // Support both JSON body and form-urlencoded body
  const username = (req.body?.username ?? '').toString().trim();

  // Validation — username must not be empty
  if (!username) {
    return res.status(400).json({
      success: false,
      error  : 'Bad Request',
      message: 'Trường "username" không được để trống.'
    });
  }

  // Optional: prevent re-login without logout (idempotent behaviour)
  if (req.session.username) {
    return res.status(200).json({
      success: true,
      message: `Bạn đã đăng nhập rồi với tên "${req.session.username}".`
    });
  }

  // Initialise session data
  req.session.username  = username;
  req.session.loginTime = new Date().toISOString();
  req.session.viewCount = 0;

  return res.status(200).json({
    success : true,
    message : `Đăng nhập thành công! Xin chào, ${username}.`,
    username,
    loginTime: req.session.loginTime
  });
});

// ──────────────────────────────────────────────────────────────

// [4] GET /profile — Protected route; increments view counter
app.get('/profile', requireAuth, (req, res) => {
  // Increment view counter on every access
  req.session.viewCount += 1;

  return res.status(200).json({
    success  : true,
    username : req.session.username,
    loginTime: req.session.loginTime,
    viewCount: req.session.viewCount
  });
});

// ──────────────────────────────────────────────────────────────

// [5] POST /logout (also accept GET for convenience)
function logoutHandler(req, res) {
  // If no session exists, just return success (idempotent)
  if (!req.session.username) {
    return res.status(200).json({
      success: true,
      message: 'Bạn chưa đăng nhập (không có session nào để xóa).'
    });
  }

  const username = req.session.username;

  // Destroy session on the server side
  req.session.destroy((err) => {
    if (err) {
      // Pass to global error handler
      return next(err);
    }

    // Clear the session cookie on the client side
    res.clearCookie('connect.sid', { httpOnly: true, sameSite: 'lax' });

    return res.status(200).json({
      success : true,
      message : `Đăng xuất thành công! Tạm biệt, ${username}.`
    });
  });
}

app.post('/logout', logoutHandler);
app.get('/logout',  logoutHandler);  // Convenience for browser testing

// ──────────────────────────────────────────────────────────────
// 4. 404 HANDLER — catches routes that don't exist
// ──────────────────────────────────────────────────────────────

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error  : 'Not Found',
    message: `Route "${req.method} ${req.originalUrl}" không tồn tại.`
  });
});

// ──────────────────────────────────────────────────────────────
// 5. GLOBAL ERROR HANDLER — must have 4 parameters (err, req, res, next)
// ──────────────────────────────────────────────────────────────

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[Global Error Handler]', err);

  // Avoid leaking stack traces in production
  const isDev     = process.env.NODE_ENV !== 'production';
  const statusCode = err.status || err.statusCode || 500;

  return res.status(statusCode).json({
    success: false,
    error  : 'Internal Server Error',
    message: isDev ? err.message : 'Đã xảy ra lỗi phía máy chủ. Vui lòng thử lại sau.',
    ...(isDev && { stack: err.stack })
  });
});

// ──────────────────────────────────────────────────────────────
// 6. START SERVER
// ──────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`✅  Mini Profile App is running on http://localhost:${PORT}`);
  console.log(`📌  Environment : ${process.env.NODE_ENV || 'development'}`);
});

module.exports = app; // Export for testing purposes
