import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

const AuthContext = createContext(null);

async function fetchUserProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, role, is_active')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error('Gagal memuat profil akun. Periksa koneksi lalu coba lagi.');
  }

  if (!data) {
    throw new Error('Profil akun belum terdaftar di sistem. Hubungi Admin toko.');
  }

  if (!data.is_active) {
    throw new Error('Akun ini sedang dinonaktifkan. Hubungi Admin toko.');
  }

  return data;
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const hydrateSession = useCallback(async (nextSession) => {
    if (!nextSession?.user) {
      setSession(null);
      setProfile(null);
      setLoading(false);
      return;
    }

    try {
      const nextProfile = await fetchUserProfile(nextSession.user.id);
      setSession(nextSession);
      setProfile(nextProfile);
      setAuthError('');
    } catch (err) {
      await supabase.auth.signOut();
      setSession(null);
      setProfile(null);
      setAuthError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthError(
        'Konfigurasi Supabase belum lengkap. Pastikan VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY terisi di .env.local.',
      );
      setLoading(false);
      return undefined;
    }

    let active = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setAuthError('Gagal memeriksa sesi login.');
        setLoading(false);
        return;
      }
      hydrateSession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === 'SIGNED_OUT') {
        setSession(null);
        setProfile(null);
        setLoading(false);
        return;
      }
      // Jalankan query profil di luar callback auth untuk mencegah deadlock
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        setTimeout(() => {
          if (active) {
            hydrateSession(nextSession);
          }
        }, 0);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [hydrateSession]);

  const signIn = useCallback(async (email, password) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Konfigurasi Supabase belum lengkap.');
    }

    setAuthError('');
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      if (error.message?.toLowerCase().includes('invalid login credentials')) {
        throw new Error('Email atau kata sandi salah.');
      }
      if (error.message?.toLowerCase().includes('email not confirmed')) {
        throw new Error('Email akun belum dikonfirmasi.');
      }
      throw new Error('Tidak dapat masuk saat ini. Periksa koneksi internet lalu coba lagi.');
    }

    try {
      const nextProfile = await fetchUserProfile(data.user.id);
      setSession(data.session);
      setProfile(nextProfile);
      return nextProfile;
    } catch (profileErr) {
      await supabase.auth.signOut();
      setSession(null);
      setProfile(null);
      throw profileErr;
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError('');
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        loading,
        authError,
        isConfigured: isSupabaseConfigured,
        signIn,
        signOut,
        clearAuthError: () => setAuthError(''),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
