import React, { useEffect, useState } from 'react';
import { isEmailAllowed, isSupabaseConfigured, supabase } from '../lib/supabase';
import { AuthGate } from './AuthGate';

export function ProtectedRoute({ siteName, siteTagline, children }) {
  const [checking, setChecking] = useState(isSupabaseConfigured);
  const [user, setUser] = useState(null);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;
    let mounted = true;

    const validateCurrentUser = async () => {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (!mounted) return;
        if (error || !data?.user) {
          setUser(null);
        } else if (!isEmailAllowed(data.user.email)) {
          await supabase.auth.signOut();
          if (!mounted) return;
          setUser(null);
          setAuthError(`Access restricted: ${data.user.email} is not on the allowed email list.`);
        } else {
          setAuthError('');
          setUser(data.user);
        }
      } catch {
        if (mounted) setUser(null);
      } finally {
        if (mounted) setChecking(false);
      }
    };

    validateCurrentUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setUser(null);
        setChecking(false);
        return;
      }
      // Verify against Auth server whenever session changes
      validateCurrentUser();
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (!isSupabaseConfigured) {
    return children({ user: null, isCloudAuth: false });
  }

  if (checking) {
    return (
      <div className="auth-shell">
        <div className="auth-card" style={{ textAlign: 'center', padding: 36 }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>Verifying secure session...</div>
          <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 6 }}>
            Connecting to Supabase Auth
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        siteName={siteName}
        siteTagline={siteTagline}
        externalError={authError}
      />
    );
  }

  return children({ user, isCloudAuth: true });
}
