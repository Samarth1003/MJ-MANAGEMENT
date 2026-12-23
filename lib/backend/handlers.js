import {
  buildClearSessionCookie,
  buildSessionCookie,
  generateOtpCode,
  getSessionFromRequest,
  hashOtp,
  signOtpChallenge,
  signSessionToken,
  verifyOtpChallenge,
  verifyOtpHash,
} from './crypto.js';
import { getAdminEmails, loadLocalEnv, normalizeEmail } from './env.js';
import { isMailerConfigured, sendOtpEmail } from './mailer.js';
import {
  deleteOtpRecord,
  deleteUser,
  getOtpRecord,
  getSharedLedger,
  getUserPermission,
  incrementOtpAttempts,
  listAllUsers,
  saveOtpRecord,
  saveSharedLedger,
  upsertUser,
} from './store.js';

function isSecureRequest(req) {
  const proto = req.headers?.['x-forwarded-proto'];
  if (proto === 'https') return true;
  return Boolean(process.env.VERCEL);
}

export async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    return req.body ? JSON.parse(req.body) : {};
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let bytes = 0;
    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > 5 * 1024 * 1024) {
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

export function sendJson(res, statusCode, payload, extraHeaders = {}) {
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function requireAuth(req, res) {
  loadLocalEnv();
  const session = getSessionFromRequest(req);
  if (!session?.email) {
    sendJson(res, 401, { error: 'Not signed in' });
    return null;
  }
  const user = await getUserPermission(session.email);
  if (!user) {
    sendJson(res, 403, { error: 'Access revoked or user not authorized' });
    return null;
  }
  return user;
}

export async function handleSendOtp(req, res) {
  loadLocalEnv();
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' });

  try {
    const body = await readJsonBody(req);
    const email = normalizeEmail(body.email);
    if (!email || !email.includes('@')) {
      return sendJson(res, 400, { error: 'Please enter a valid email address.' });
    }

    if (getAdminEmails().length === 0) {
      return sendJson(res, 500, {
        error: 'ADMIN_EMAIL / SMTP_USER is not configured on the server yet.',
      });
    }

    const permission = await getUserPermission(email);
    if (!permission) {
      return sendJson(res, 403, {
        error: 'This email is not approved. Ask the Admin to add your email first.',
      });
    }

    let existing = null;
    try {
      existing = await getOtpRecord(email);
    } catch {
      // Fallback to stateless challenge token if otp_codes table lacks grants
    }
    if (existing?.last_sent_at) {
      const secondsSinceLast = (Date.now() - new Date(existing.last_sent_at).getTime()) / 1000;
      if (secondsSinceLast < 25) {
        return sendJson(res, 429, {
          error: `Please wait ${Math.ceil(25 - secondsSinceLast)}s before requesting another OTP.`,
        });
      }
    }

    const otpCode = generateOtpCode();
    const otpHash = hashOtp(email, otpCode);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    try {
      await saveOtpRecord({ email, otpHash, expiresAt });
    } catch {
      // Stateless challengeToken handles verification even without otp_codes table
    }
    const challengeToken = signOtpChallenge({ email, otpHash, expiresAt });

    const roleLabel =
      permission.role === 'admin'
        ? 'Admin (Full Control)'
        : permission.role === 'editor'
          ? 'Editor (Can View & Edit)'
          : 'Viewer (Read-Only)';

    if (!isMailerConfigured()) {
      return sendJson(res, 500, {
        error:
          'Gmail SMTP App Password (SMTP_PASS) is not set yet. Add your 16-digit Google App Password in .env / Vercel Environment Variables.',
      });
    }

    await sendOtpEmail({ toEmail: email, otpCode, roleLabel });
    return sendJson(res, 200, {
      ok: true,
      challengeToken,
      message: `6-digit OTP sent to ${email} from Admin mail.`,
    });
  } catch (err) {
    return sendJson(res, 500, { error: err.message || 'Failed to send OTP' });
  }
}

export async function handleVerifyOtp(req, res) {
  loadLocalEnv();
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' });

  try {
    const body = await readJsonBody(req);
    const email = normalizeEmail(body.email);
    const code = String(body.code || '').trim();
    const challengeToken = body.challengeToken;

    if (!email || !code) {
      return sendJson(res, 400, { error: 'Email and 6-digit OTP are required.' });
    }

    const permission = await getUserPermission(email);
    if (!permission) {
      return sendJson(res, 403, { error: 'Email is no longer authorized.' });
    }

    let record = null;
    try {
      record = await getOtpRecord(email);
    } catch {
      // Fallback to stateless challengeToken
    }
    if (record) {
      if (new Date(record.expires_at).getTime() < Date.now()) {
        await deleteOtpRecord(email);
        return sendJson(res, 400, { error: 'OTP expired. Please request a new one.' });
      }
      if ((record.attempts || 0) >= 5) {
        await deleteOtpRecord(email);
        return sendJson(res, 429, { error: 'Too many wrong attempts. Request a new OTP.' });
      }
      if (!verifyOtpHash(email, code, record.otp_hash)) {
        await incrementOtpAttempts(email, (record.attempts || 0) + 1);
        return sendJson(res, 400, { error: 'Invalid OTP code. Please check and try again.' });
      }
      await deleteOtpRecord(email);
    } else {
      const challenge = verifyOtpChallenge(challengeToken);
      if (!challenge || challenge.email !== email) {
        return sendJson(res, 400, { error: 'No active OTP found. Please request a new OTP.' });
      }
      if (new Date(challenge.expiresAt).getTime() < Date.now()) {
        return sendJson(res, 400, { error: 'OTP expired. Please request a new one.' });
      }
      if (!verifyOtpHash(email, code, challenge.otpHash)) {
        return sendJson(res, 400, { error: 'Invalid OTP code. Please check and try again.' });
      }
    }

    const token = signSessionToken(email);
    const cookie = buildSessionCookie(token, isSecureRequest(req));

    return sendJson(
      res,
      200,
      { ok: true, user: permission },
      { 'Set-Cookie': cookie }
    );
  } catch (err) {
    return sendJson(res, 500, { error: err.message || 'Verification failed' });
  }
}

export async function handleMe(req, res) {
  loadLocalEnv();
  if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' });

  try {
    const authConfigured = getAdminEmails().length > 0;
    if (!authConfigured) {
      return sendJson(res, 200, {
        authenticated: false,
        authConfigured: false,
        mailerConfigured: isMailerConfigured(),
        user: null,
      });
    }

    const session = getSessionFromRequest(req);
    if (!session?.email) {
      return sendJson(res, 200, {
        authenticated: false,
        authConfigured: true,
        mailerConfigured: isMailerConfigured(),
        user: null,
      });
    }

    const user = await getUserPermission(session.email);
    if (!user) {
      return sendJson(
        res,
        200,
        {
          authenticated: false,
          authConfigured: true,
          mailerConfigured: isMailerConfigured(),
          user: null,
          error: 'Your access was removed by the Admin.',
        },
        { 'Set-Cookie': buildClearSessionCookie(isSecureRequest(req)) }
      );
    }

    return sendJson(res, 200, {
      authenticated: true,
      authConfigured: true,
      mailerConfigured: isMailerConfigured(),
      user,
    });
  } catch (err) {
    return sendJson(res, 500, { error: err.message || 'Session check failed' });
  }
}

export async function handleLogout(req, res) {
  loadLocalEnv();
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' });
  return sendJson(
    res,
    200,
    { ok: true },
    { 'Set-Cookie': buildClearSessionCookie(isSecureRequest(req)) }
  );
}

export async function handleLedger(req, res) {
  const user = await requireAuth(req, res);
  if (!user) return;

  try {
    if (req.method === 'GET') {
      const row = await getSharedLedger();
      return sendJson(res, 200, {
        exists: Boolean(row?.data),
        storageMode: row?.storageMode || 'cloud',
        data: row?.data || null,
        updatedAt: row?.updated_at || null,
        updatedBy: row?.updated_by || null,
      });
    }

    if (req.method === 'PUT') {
      if (!user.canEdit) {
        return sendJson(res, 403, {
          error: 'View-only access: only Admin or Editors can modify ledger entries.',
        });
      }
      const body = await readJsonBody(req);
      if (!body || typeof body !== 'object' || !Array.isArray(body.companies)) {
        return sendJson(res, 400, { error: 'Invalid ledger payload' });
      }
      const saved = await saveSharedLedger(body, user.email);
      return sendJson(res, 200, saved);
    }

    return sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    return sendJson(res, 500, { error: err.message || 'Ledger operation failed' });
  }
}

export async function handleAdminUsers(req, res) {
  const user = await requireAuth(req, res);
  if (!user) return;

  if (user.role !== 'admin') {
    return sendJson(res, 403, { error: 'Only Admin can manage users and rights.' });
  }

  try {
    if (req.method === 'GET') {
      const result = await listAllUsers();
      return sendJson(res, 200, result);
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const saved = await upsertUser({
        email: body.email,
        name: body.name,
        role: body.role,
        isActive: body.isActive !== false,
        addedBy: user.email,
      });
      return sendJson(res, 200, { ok: true, user: saved });
    }

    if (req.method === 'DELETE') {
      const body = await readJsonBody(req);
      await deleteUser(body.email);
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    return sendJson(res, 400, { error: err.message || 'User management failed' });
  }
}
