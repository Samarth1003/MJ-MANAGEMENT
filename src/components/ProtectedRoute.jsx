import React, { useCallback, useEffect, useState } from 'react';
import { AuthGate } from './AuthGate';

export function ProtectedRoute({ siteName, siteTagline, children }) {
  const [status, setStatus] = useState('checking'); // 'checking' | 'open' | 'locked' | 'authenticated'
  const [user, setUser] = useState(null);
  const [authError, setAuthError] = useState('');

  const checkSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        // Static preview without backend API
        setStatus('open');
        setUser(null);
        return;
      }
      const data = await res.json();
      if (!data.authConfigured) {
        setStatus('open');
        setUser(null);
        return;
      }
      if (data.authenticated && data.user) {
        setUser(data.user);
        setAuthError('');
        setStatus('authenticated');
      } else {
        setUser(null);
        setAuthError(data.error || '');
        setStatus('locked');
      }
    } catch {
      setStatus('open');
      setUser(null);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {
      // ignore
    }
    setUser(null);
    setStatus('locked');
  };

  if (status === 'checking') {
    return (
      <div className="auth-shell">
        <div className="auth-card" style={{ textAlign: 'center', padding: 36 }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>Checking session...</div>
          <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 6 }}>
            Connecting to {siteName}
          </div>
        </div>
      </div>
    );
  }

  if (status === 'locked') {
    return (
      <AuthGate
        siteName={siteName}
        siteTagline={siteTagline}
        externalError={authError}
        onAuthenticated={(authedUser) => {
          setUser(authedUser);
          setAuthError('');
          setStatus('authenticated');
        }}
      />
    );
  }

  return children({
    user,
    isCloudAuth: status === 'authenticated',
    onLogout: handleLogout,
  });
}
