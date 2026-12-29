import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { AlertCircleIcon } from './Icons.jsx';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { session, profile, loading } = useAuth();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="auth-loading" role="status">
        Memeriksa sesi login...
      </div>
    );
  }

  if (!session || !profile) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return (
      <section className="placeholder-page" aria-labelledby="access-denied-title">
        <div className="placeholder-card">
          <div className="alert-banner alert-error" role="alert">
            <AlertCircleIcon size={20} className="alert-banner-icon" />
            <div>
              <p id="access-denied-title" className="alert-banner-title">
                Akses dibatasi
              </p>
              <p>Halaman ini khusus untuk peran Admin. Akunmu masuk sebagai Kasir.</p>
            </div>
          </div>
          <div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate('/pos')}
            >
              Kembali ke Kasir
            </button>
          </div>
        </div>
      </section>
    );
  }

  return children;
}
