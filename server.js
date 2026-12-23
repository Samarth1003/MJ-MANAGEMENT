import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLocalEnv } from './lib/backend/env.js';
import {
  handleAdminUsers,
  handleLedger,
  handleLogout,
  handleMe,
  handleSendOtp,
  handleVerifyOtp,
  sendJson,
} from './lib/backend/handlers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

loadLocalEnv(__dirname);

const PORT = Number(process.env.PORT || 3000);
const DIST_DIR = path.join(__dirname, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function serveStaticFile(reqPath, res) {
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Frontend build not found. Run "npm run build" first or use "npm run dev".');
    return;
  }

  const cleanPath = reqPath.split('?')[0];
  let targetPath = path.join(DIST_DIR, cleanPath === '/' ? 'index.html' : cleanPath);

  if (!targetPath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(targetPath) || fs.statSync(targetPath).isDirectory()) {
    targetPath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(targetPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(targetPath, (err, content) => {
    if (err) {
      res.writeHead(500);
      res.end('Error reading file');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const rawUrl = req.url || '/';
  const pathname = rawUrl.split('?')[0];

  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, service: 'mj-trading-hub' });
  }
  if (pathname === '/api/auth/send-otp') return handleSendOtp(req, res);
  if (pathname === '/api/auth/verify-otp') return handleVerifyOtp(req, res);
  if (pathname === '/api/auth/me') return handleMe(req, res);
  if (pathname === '/api/auth/logout') return handleLogout(req, res);
  if (pathname === '/api/ledger') return handleLedger(req, res);
  if (pathname === '/api/admin/users') return handleAdminUsers(req, res);

  serveStaticFile(rawUrl, res);
});

server.listen(PORT, () => {
  console.log(`MJ Trading Hub running at http://localhost:${PORT}`);
});
