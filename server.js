import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'ledger.json');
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

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > 5 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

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
  const url = req.url || '/';

  if (url === '/api/health' && req.method === 'GET') {
    sendJson(res, 200, { ok: true, service: 'mj-trading-hub' });
    return;
  }

  if (url === '/api/data' && req.method === 'GET') {
    try {
      ensureDataDir();
      if (!fs.existsSync(DATA_FILE)) {
        sendJson(res, 200, { exists: false, data: null });
        return;
      }
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const data = JSON.parse(raw);
      sendJson(res, 200, { exists: true, data });
    } catch (err) {
      sendJson(res, 500, { error: 'Failed to load ledger data', details: err.message });
    }
    return;
  }

  if (url === '/api/data' && req.method === 'PUT') {
    try {
      const body = await readRequestBody(req);
      if (!body || typeof body !== 'object' || !Array.isArray(body.companies)) {
        sendJson(res, 400, { error: 'Invalid ledger payload' });
        return;
      }
      ensureDataDir();
      const tmpFile = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(body, null, 2), 'utf8');
      fs.renameSync(tmpFile, DATA_FILE);
      sendJson(res, 200, { ok: true, savedAt: new Date().toISOString() });
    } catch (err) {
      sendJson(res, 500, { error: 'Failed to save ledger data', details: err.message });
    }
    return;
  }

  serveStaticFile(url, res);
});

server.listen(PORT, () => {
  console.log(`MJ Trading Hub running at http://localhost:${PORT}`);
});
