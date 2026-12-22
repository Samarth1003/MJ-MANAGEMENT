import React, { useState } from 'react';
import { Lock, Mail, KeyRound, ShieldCheck, ArrowRight, CheckCircle2 } from 'lucide-react';
import { ALLOWED_EMAILS, isEmailAllowed, supabase } from '../lib/supabase';

export function AuthGate({ siteName, siteTagline, externalError }) {
  const [authMode, setAuthMode] = useState('otp'); // 'otp' | 'password'
  const [email, setEmail] = useState(ALLOWED_EMAILS[0] || '');
  const [password, setPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpToken, setOtpToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(externalError || '');
  const [info, setInfo] = useState('');

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const cleanEmail = email.trim().toLowerCase();
    if (!isEmailAllowed(cleanEmail)) {
      setError('This email is not authorized to access this trading portal.');
      return;
    }

    setLoading(true);
    try {
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          emailRedirectTo: window.location.origin + window.location.pathname,
        },
      });
      if (otpError) {
        setError(otpError.message);
      } else {
        setOtpSent(true);
        setInfo(`Login link / OTP sent to ${cleanEmail}. Check your inbox!`);
      }
    } catch (err) {
      setError(err?.message || 'Failed to send login email.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    if (!otpToken.trim()) return;

    setLoading(true);
    try {
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: otpToken.trim(),
        type: 'email',
      });
      if (verifyErr) {
        setError(verifyErr.message);
      }
    } catch (err) {
      setError(err?.message || 'Invalid or expired OTP code.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const cleanEmail = email.trim().toLowerCase();
    if (!isEmailAllowed(cleanEmail)) {
      setError('This email is not authorized to access this trading portal.');
      return;
    }

    setLoading(true);
    try {
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (signInErr) {
        setError(signInErr.message);
      }
    } catch (err) {
      setError(err?.message || 'Login failed.');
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
          <span>
            Protected Portal · Supabase Auth
            {ALLOWED_EMAILS.length > 0 ? ` · Restricted to ${ALLOWED_EMAILS.join(', ')}` : ''}
          </span>
        </div>

        <div className="pill-tabs" style={{ width: '100%', marginBottom: 16 }}>
          <button
            type="button"
            className={`pill-tab ${authMode === 'otp' ? 'active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => {
              setAuthMode('otp');
              setError('');
              setInfo('');
            }}
          >
            <Mail size={14} /> Email OTP / Link
          </button>
          <button
            type="button"
            className={`pill-tab ${authMode === 'password' ? 'active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => {
              setAuthMode('password');
              setOtpSent(false);
              setError('');
              setInfo('');
            }}
          >
            <KeyRound size={14} /> Password
          </button>
        </div>

        {error && <div className="auth-alert auth-alert-error">{error}</div>}
        {info && (
          <div className="auth-alert auth-alert-info">
            <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
            <span>{info}</span>
          </div>
        )}

        {authMode === 'otp' ? (
          otpSent ? (
            <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field">
                <label>Enter 6-Digit Email OTP (or click the Magic Link in your email)</label>
                <input
                  className="input"
                  placeholder="123456"
                  value={otpToken}
                  onChange={(e) => setOtpToken(e.target.value)}
                  autoFocus
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={loading} style={{ justifyContent: 'center' }}>
                {loading ? 'Verifying...' : 'Verify OTP & Open Dashboard'}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setOtpSent(false);
                  setOtpToken('');
                  setInfo('');
                }}
              >
                Use another email or resend
              </button>
            </form>
          ) : (
            <form onSubmit={handleSendOtp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field">
                <label>Authorized Email Address</label>
                <input
                  type="email"
                  required
                  className="input"
                  placeholder="you@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={loading} style={{ justifyContent: 'center' }}>
                {loading ? 'Sending...' : 'Send Login Link / OTP'} <ArrowRight size={15} />
              </button>
            </form>
          )
        ) : (
          <form onSubmit={handlePasswordLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label>Email Address</label>
              <input
                type="email"
                required
                className="input"
                placeholder="you@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Password</label>
              <input
                type="password"
                required
                className="input"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ justifyContent: 'center' }}>
              <Lock size={15} /> {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
