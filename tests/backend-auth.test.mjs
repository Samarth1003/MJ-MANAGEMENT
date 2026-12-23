import assert from 'node:assert/strict';
import {
  generateOtpCode,
  hashOtp,
  signOtpChallenge,
  signSessionToken,
  verifyOtpChallenge,
  verifyOtpHash,
  verifySessionToken,
} from '../lib/backend/crypto.js';
import { getUserPermission } from '../lib/backend/store.js';

process.env.AUTH_SECRET = 'test-secret-0123456789abcdef0123456789abcdef';
process.env.ADMIN_EMAIL = 'admin@mj.com';
process.env.EDITOR_EMAILS = 'editor@mj.com';
process.env.VIEWER_EMAILS = 'viewer@mj.com';

// 1. OTP hashing, stateless challenge, & verification
{
  const code = generateOtpCode();
  assert.match(code, /^\d{6}$/);
  const h = hashOtp('Admin@Example.com', code);
  assert.equal(verifyOtpHash('admin@example.com', code, h), true);
  assert.equal(verifyOtpHash('admin@example.com', '000000', h), false);
  assert.equal(verifyOtpHash('other@example.com', code, h), false);

  const challenge = signOtpChallenge({
    email: 'admin@mj.com',
    otpHash: h,
    expiresAt: new Date(Date.now() + 60000).toISOString(),
  });
  const parsed = verifyOtpChallenge(challenge);
  assert.ok(parsed);
  assert.equal(parsed.email, 'admin@mj.com');
  assert.equal(verifyOtpChallenge(`${challenge}x`), null);
}

// 2. Role permissions from env
{
  const admin = await getUserPermission('Admin@mj.com');
  assert.equal(admin?.role, 'admin');
  assert.equal(admin?.canEdit, true);

  const editor = await getUserPermission('editor@mj.com');
  assert.equal(editor?.role, 'editor');
  assert.equal(editor?.canEdit, true);

  const viewer = await getUserPermission('viewer@mj.com');
  assert.equal(viewer?.role, 'viewer');
  assert.equal(viewer?.canEdit, false);

  const stranger = await getUserPermission('stranger@mj.com');
  assert.equal(stranger, null);
}

// 2. Session signing & tamper rejection
{
  const token = signSessionToken('Editor@Company.com');
  const verified = verifySessionToken(token);
  assert.ok(verified);
  assert.equal(verified.email, 'editor@company.com');

  const tampered = `${token.slice(0, -2)}aa`;
  assert.equal(verifySessionToken(tampered), null);
}

console.log('All backend OTP & session security tests passed!');
