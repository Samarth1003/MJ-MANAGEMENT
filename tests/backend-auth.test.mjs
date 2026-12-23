import assert from 'node:assert/strict';
import {
  generateOtpCode,
  hashOtp,
  signSessionToken,
  verifyOtpHash,
  verifySessionToken,
} from '../lib/backend/crypto.js';

process.env.AUTH_SECRET = 'test-secret-0123456789abcdef0123456789abcdef';

// 1. OTP hashing & verification
{
  const code = generateOtpCode();
  assert.match(code, /^\d{6}$/);
  const h = hashOtp('Admin@Example.com', code);
  assert.equal(verifyOtpHash('admin@example.com', code, h), true);
  assert.equal(verifyOtpHash('admin@example.com', '000000', h), false);
  assert.equal(verifyOtpHash('other@example.com', code, h), false);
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
