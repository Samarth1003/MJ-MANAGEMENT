import React, { useState } from 'react';
import { Mail, ShieldCheck, ArrowRight, CheckCircle2, KeyRound } from 'lucide-react';

export function AuthGate({ siteName, siteTagline, externalError, onAuthenticated }) {
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(externalError || '');
  const [info, setInfo] = useState('');

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;

    setLoading(true);
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not send OTP.');
      } else {
        setOtpSent(true);
        if (data.challengeToken) setChallengeToken(data.challengeToken);
        setInfo(data.message || `6-digit OTP sent to ${cleanEmail}.`);
      }
    } catch {
      setError('Network error while contacting server.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = otpCode.trim();
    if (!cleanCode) return;

    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: cleanEmail, code: cleanCode, challengeToken }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.user) {
        setError(data.error || 'Invalid OTP code.');
      } else {
        onAuthenticated(data.user);
      }
    } catch {
      setError('Network error while verifying OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-logo" style={{ width: 46, height: 46, fontSize: 18 }}>
            MJ
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 21, fontWeight: 800 }}>{siteName}</h1>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#64748b' }}>{siteTagline}</p>
          </div>
        </div>

        <div className="auth-security-note">
          <ShieldCheck size={16} color="#059669" />
          <span>Admin-Approved Email OTP Login · Role-Based Access</span>
        </div>

        {error && <div className="auth-alert auth-alert-error">{error}</div>}
        {info && (
          <div className="auth-alert auth-alert-info">
            <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
            <span>{info}</span>
          </div>
        )}

        {otpSent ? (
          <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            <div className="field">
              <label>Enter 6-Digit OTP sent to {email.trim().toLowerCase()}</label>
              <input
                className="input"
                inputMode="numeric"
                maxLength={6}
                required
                placeholder="e.g. 482910"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                style={{ fontSize: 18, letterSpacing: '0.25em', fontWeight: 700, textAlign: 'center' }}
                autoFocus
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || otpCode.length < 6}
              style={{ justifyContent: 'center' }}
            >
              <KeyRound size={15} /> {loading ? 'Verifying...' : 'Verify OTP & Open Dashboard'}
            </button>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setOtpSent(false);
                  setOtpCode('');
                  setInfo('');
                  setError('');
                }}
              >
                Change Email
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={loading}
                onClick={handleSendOtp}
              >
                Resend OTP
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSendOtp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label>Your Authorized Email Address</label>
              <input
                type="email"
                required
                className="input"
                placeholder="Enter your email ID"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              style={{ justifyContent: 'center' }}
            >
              <Mail size={15} /> {loading ? 'Sending OTP...' : 'Send 6-Digit Login OTP'}{' '}
              <ArrowRight size={15} />
            </button>
            <p style={{ margin: 0, fontSize: 12, color: '#64748b', lineHeight: 1.45 }}>
              Only the <strong>Admin</strong> and users approved by the Admin receive an OTP from the Admin&apos;s mail.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
