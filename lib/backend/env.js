import fs from 'node:fs';
import path from 'node:path';

let loaded = false;

export function loadLocalEnv(rootDir = process.cwd()) {
  if (loaded) return;
  loaded = true;
  const envPath = path.join(rootDir, '.env');
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function parseEmailList(raw) {
  return String(raw || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function getAdminEmails() {
  return parseEmailList(process.env.ADMIN_EMAIL || process.env.SMTP_USER || '');
}

export function getEditorEmails() {
  return parseEmailList(process.env.EDITOR_EMAILS || '');
}

export function getViewerEmails() {
  return parseEmailList(process.env.VIEWER_EMAILS || '');
}

export function isAdminEmail(email) {
  if (!email) return false;
  return getAdminEmails().includes(String(email).trim().toLowerCase());
}

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}
