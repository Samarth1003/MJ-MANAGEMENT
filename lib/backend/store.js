import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { getAdminEmails, isAdminEmail, normalizeEmail } from './env.js';

const LOCAL_STORE_PATH = path.join(process.cwd(), 'data', 'server-store.json');

let cachedClient = null;
let cachedKey = '';

function getServiceClient() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key || key.includes('PASTE_YOUR_')) return null;

  const signature = `${url}:${key}`;
  if (!cachedClient || cachedKey !== signature) {
    cachedClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    cachedKey = signature;
  }
  return cachedClient;
}

function assertStoreAvailable() {
  const client = getServiceClient();
  if (client) return { mode: 'supabase', client };
  if (process.env.VERCEL) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY is missing in Vercel Environment Variables. Please add it from Supabase Project Settings -> API Keys.'
    );
  }
  return { mode: 'local', client: null };
}

function readLocalStore() {
  if (!fs.existsSync(LOCAL_STORE_PATH)) {
    return { users: [], otps: {}, ledger: null };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(LOCAL_STORE_PATH, 'utf8'));
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      otps: parsed.otps && typeof parsed.otps === 'object' ? parsed.otps : {},
      ledger: parsed.ledger || null,
    };
  } catch {
    return { users: [], otps: {}, ledger: null };
  }
}

function writeLocalStore(store) {
  const dir = path.dirname(LOCAL_STORE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = `${LOCAL_STORE_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmp, LOCAL_STORE_PATH);
}

export async function getUserPermission(rawEmail) {
  const email = normalizeEmail(rawEmail);
  if (!email) return null;

  if (isAdminEmail(email)) {
    return {
      email,
      name: 'Primary Admin',
      role: 'admin',
      isActive: true,
      canEdit: true,
      isPrimaryAdmin: true,
    };
  }

  const { mode, client } = assertStoreAvailable();
  if (mode === 'supabase') {
    const { data, error } = await client
      .from('app_users')
      .select('email, name, role, is_active')
      .eq('email', email)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data || !data.is_active) return null;
    return {
      email: data.email,
      name: data.name || '',
      role: data.role,
      isActive: data.is_active,
      canEdit: data.role === 'admin' || data.role === 'editor',
      isPrimaryAdmin: false,
    };
  }

  const store = readLocalStore();
  const found = store.users.find((u) => u.email === email && u.isActive !== false);
  if (!found) return null;
  return {
    email: found.email,
    name: found.name || '',
    role: found.role,
    isActive: true,
    canEdit: found.role === 'admin' || found.role === 'editor',
    isPrimaryAdmin: false,
  };
}

export async function listAllUsers() {
  const adminEmails = getAdminEmails();
  const admins = adminEmails.map((email) => ({
    email,
    name: 'Primary Admin',
    role: 'admin',
    isActive: true,
    isPrimaryAdmin: true,
  }));

  const { mode, client } = assertStoreAvailable();
  let dbUsers = [];
  if (mode === 'supabase') {
    const { data, error } = await client
      .from('app_users')
      .select('email, name, role, is_active, added_by, created_at')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    dbUsers = (data || []).map((u) => ({
      email: u.email,
      name: u.name || '',
      role: u.role,
      isActive: u.is_active,
      addedBy: u.added_by,
      createdAt: u.created_at,
      isPrimaryAdmin: false,
    }));
  } else {
    const store = readLocalStore();
    dbUsers = store.users.map((u) => ({ ...u, isPrimaryAdmin: false }));
  }

  const filtered = dbUsers.filter((u) => !adminEmails.includes(u.email));
  return [...admins, ...filtered];
}

export async function upsertUser({ email: rawEmail, name, role, isActive = true, addedBy }) {
  const email = normalizeEmail(rawEmail);
  if (!email || !email.includes('@')) throw new Error('Valid email is required.');
  if (isAdminEmail(email)) {
    throw new Error('Primary Admin rights cannot be modified.');
  }
  const cleanRole = ['admin', 'editor', 'viewer'].includes(role) ? role : 'viewer';

  const { mode, client } = assertStoreAvailable();
  if (mode === 'supabase') {
    const { data, error } = await client
      .from('app_users')
      .upsert(
        {
          email,
          name: String(name || '').trim(),
          role: cleanRole,
          is_active: Boolean(isActive),
          added_by: normalizeEmail(addedBy),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'email' }
      )
      .select('email, name, role, is_active, added_by, created_at')
      .single();
    if (error) throw new Error(error.message);
    return {
      email: data.email,
      name: data.name,
      role: data.role,
      isActive: data.is_active,
      addedBy: data.added_by,
      isPrimaryAdmin: false,
    };
  }

  const store = readLocalStore();
  const idx = store.users.findIndex((u) => u.email === email);
  const record = {
    email,
    name: String(name || '').trim(),
    role: cleanRole,
    isActive: Boolean(isActive),
    addedBy: normalizeEmail(addedBy),
    createdAt: idx >= 0 ? store.users[idx].createdAt : new Date().toISOString(),
  };
  if (idx >= 0) store.users[idx] = record;
  else store.users.unshift(record);
  writeLocalStore(store);
  return { ...record, isPrimaryAdmin: false };
}

export async function deleteUser(rawEmail) {
  const email = normalizeEmail(rawEmail);
  if (!email) throw new Error('Email is required.');
  if (isAdminEmail(email)) throw new Error('Cannot remove primary Admin.');

  const { mode, client } = assertStoreAvailable();
  if (mode === 'supabase') {
    const { error } = await client.from('app_users').delete().eq('email', email);
    if (error) throw new Error(error.message);
    return;
  }

  const store = readLocalStore();
  store.users = store.users.filter((u) => u.email !== email);
  writeLocalStore(store);
}

export async function getOtpRecord(rawEmail) {
  const email = normalizeEmail(rawEmail);
  const { mode, client } = assertStoreAvailable();
  if (mode === 'supabase') {
    const { data, error } = await client
      .from('otp_codes')
      .select('email, otp_hash, expires_at, attempts, last_sent_at')
      .eq('email', email)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  }

  const store = readLocalStore();
  return store.otps[email] || null;
}

export async function saveOtpRecord({ email: rawEmail, otpHash, expiresAt }) {
  const email = normalizeEmail(rawEmail);
  const nowIso = new Date().toISOString();
  const { mode, client } = assertStoreAvailable();
  if (mode === 'supabase') {
    const { error } = await client.from('otp_codes').upsert(
      {
        email,
        otp_hash: otpHash,
        expires_at: expiresAt,
        attempts: 0,
        last_sent_at: nowIso,
      },
      { onConflict: 'email' }
    );
    if (error) throw new Error(error.message);
    return;
  }

  const store = readLocalStore();
  store.otps[email] = {
    email,
    otp_hash: otpHash,
    expires_at: expiresAt,
    attempts: 0,
    last_sent_at: nowIso,
  };
  writeLocalStore(store);
}

export async function incrementOtpAttempts(rawEmail, nextAttempts) {
  const email = normalizeEmail(rawEmail);
  const { mode, client } = assertStoreAvailable();
  if (mode === 'supabase') {
    const { error } = await client
      .from('otp_codes')
      .update({ attempts: nextAttempts })
      .eq('email', email);
    if (error) throw new Error(error.message);
    return;
  }

  const store = readLocalStore();
  if (store.otps[email]) {
    store.otps[email].attempts = nextAttempts;
    writeLocalStore(store);
  }
}

export async function deleteOtpRecord(rawEmail) {
  const email = normalizeEmail(rawEmail);
  const { mode, client } = assertStoreAvailable();
  if (mode === 'supabase') {
    await client.from('otp_codes').delete().eq('email', email);
    return;
  }

  const store = readLocalStore();
  delete store.otps[email];
  writeLocalStore(store);
}

export async function getSharedLedger() {
  const { mode, client } = assertStoreAvailable();
  if (mode === 'supabase') {
    const { data, error } = await client
      .from('trading_ledgers')
      .select('data, updated_at, updated_by')
      .eq('workspace_key', 'main')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data || null;
  }

  const store = readLocalStore();
  return store.ledger ? { data: store.ledger, updated_at: new Date().toISOString() } : null;
}

export async function saveSharedLedger(ledgerData, updatedBy) {
  const { mode, client } = assertStoreAvailable();
  const nowIso = new Date().toISOString();
  if (mode === 'supabase') {
    const { error } = await client.from('trading_ledgers').upsert(
      {
        workspace_key: 'main',
        site_name: ledgerData.siteName || 'MJ Trading Hub',
        site_tagline: ledgerData.siteTagline || 'Classic Papers, Viva Boards & Partner Ledger',
        currency: ledgerData.currency || 'INR',
        data: ledgerData,
        updated_by: normalizeEmail(updatedBy),
        updated_at: nowIso,
      },
      { onConflict: 'workspace_key' }
    );
    if (error) throw new Error(error.message);
    return { ok: true, savedAt: nowIso };
  }

  const store = readLocalStore();
  store.ledger = ledgerData;
  writeLocalStore(store);
  return { ok: true, savedAt: nowIso };
}
