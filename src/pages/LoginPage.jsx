import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import {
  AlertCircleIcon,
  ArrowRightIcon,
  ShieldCheckIcon,
} from '../components/Icons.jsx';
import './LoginPage.css';

export default function LoginPage() {
  const navigate = useNavigate();
  const { session, profile, loading, authError, signIn, clearAuthError } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && session && profile) {
    return <Navigate to="/pos" replace />;
  }

  const displayedError = submitError || authError;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      nextErrors.email = 'Email wajib diisi.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Format email belum valid.';
    }

    if (!password) {
      nextErrors.password = 'Kata sandi wajib diisi.';
    }

    setErrors(nextErrors);
    setSubmitError('');
    clearAuthError();

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      await signIn(trimmedEmail, password);
      navigate('/pos', { replace: true });
    } catch (err) {
      setSubmitError(err.message || 'Gagal masuk. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <header className="login-header">
        <div className="login-brand">
          <div className="login-brand-mark" aria-hidden="true">CB</div>
          <span className="login-brand-name">
            Crumbella Bakery<span className="login-brand-dot">.</span>
          </span>
        </div>
        <span className="pill-tag pill-tag-indigo">POS Kasir</span>
      </header>

      <main className="login-main">
        <section className="login-card" aria-labelledby="login-heading">
          <div className="login-card-header">
            <h1 id="login-heading" className="login-title">
              Masuk ke Kasir
            </h1>
            <p className="login-subtitle">
              Gunakan akun Admin atau Kasir untuk mulai melayani transaksi Crumbella Bakery.
            </p>
          </div>

          {displayedError && (
            <div className="alert-banner alert-error" role="alert">
              <AlertCircleIcon size={20} className="alert-banner-icon" />
              <div>
                <p className="alert-banner-title">Gagal masuk</p>
                <p>{displayedError}</p>
              </div>
            </div>
          )}

          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <div className="field-group">
              <label htmlFor="login-email" className="field-label">
                Email
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="kasir@crumbellabakery.id"
                value={email}
                disabled={submitting}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                  if (submitError) setSubmitError('');
                  if (authError) clearAuthError();
                }}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
                className={`text-input${errors.email ? ' text-input-error' : ''}`}
              />
              {errors.email && (
                <p id="login-email-error" className="field-error" role="alert">
                  <AlertCircleIcon size={14} />
                  <span>{errors.email}</span>
                </p>
              )}
            </div>

            <div className="field-group">
              <label htmlFor="login-password" className="field-label">
                Kata sandi
              </label>
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                value={password}
                disabled={submitting}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                  if (submitError) setSubmitError('');
                  if (authError) clearAuthError();
                }}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'login-password-error' : 'login-password-helper'}
                className={`text-input${errors.password ? ' text-input-error' : ''}`}
              />
              {errors.password ? (
                <p id="login-password-error" className="field-error" role="alert">
                  <AlertCircleIcon size={14} />
                  <span>{errors.password}</span>
                </p>
              ) : (
                <p id="login-password-helper" className="field-helper">
                  Akun disiapkan oleh pengelola toko melalui Supabase Auth.
                </p>
              )}
            </div>

            <div className="login-actions">
              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={submitting || loading}
              >
                <span>{submitting ? 'Memeriksa...' : 'Masuk'}</span>
                {!submitting && <ArrowRightIcon size={16} />}
              </button>
            </div>
          </form>

          <footer className="login-card-footer">
            <ShieldCheckIcon size={16} className="login-footer-icon" />
            <span>Akses dibedakan berdasarkan peran Admin dan Kasir.</span>
          </footer>
        </section>
      </main>
    </div>
  );
}
