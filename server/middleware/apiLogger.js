const db = require('../db');

const insertLog = db.prepare(`
  INSERT INTO api_logs (method, path, status, duration_ms, ip, user_id) 
  VALUES (?, ?, ?, ?, ?, ?)
`);

function apiLogger(req, res, next) {
  const start = performance.now();

  res.on('finish', () => {
    const duration = Math.round((performance.now() - start) * 100) / 100;
    try {
      insertLog.run(
        req.method,
        req.originalUrl?.split('?')[0],
        res.statusCode,
        duration,
        req.ip,
        req.user?.id || null
      );
    } catch { /* don't crash on logging failure */ }
  });

  next();
}

module.exports = apiLogger;
