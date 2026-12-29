import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import AppLayout from './components/AppLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import LoginPage from './pages/LoginPage.jsx';
import PosPage from './pages/PosPage.jsx';
import ProductsPage from './pages/ProductsPage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import ReportPage from './pages/ReportPage.jsx';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<LoginPage />} />

          <Route
            element={
              <ProtectedRoute allowedRoles={['admin', 'kasir']}>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/pos" element={<PosPage />} />
            <Route
              path="/products"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ProductsPage />
                </ProtectedRoute>
              }
            />
            <Route path="/history" element={<HistoryPage />} />
            <Route
              path="/report"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ReportPage />
                </ProtectedRoute>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
