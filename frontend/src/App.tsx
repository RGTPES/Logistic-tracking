import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { HealthPage } from './pages/HealthPage';
import { IncidentsPage } from './pages/IncidentsPage';
import { LoginPage } from './pages/LoginPage';
import { OrdersPage } from './pages/OrdersPage';
import { PublicTrackingPage } from './pages/PublicTrackingPage';
import { ShipperOrdersPage } from './pages/ShipperOrdersPage';
import { ShippersPage } from './pages/ShippersPage';

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      {/* /track works both unauthenticated and inside Layout when signed in */}
      {!user ? (
        <Route path="/track" element={<PublicTrackingPage />} />
      ) : (
        <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'SHIPPER']} />}>
          <Route element={<Layout />}>
            <Route path="/track" element={<PublicTrackingPage />} />
          </Route>
        </Route>
      )}

      {/* Authenticated routes shared by Admin & Shipper */}
      <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'SHIPPER']} />}>
        <Route element={<Layout />}>
          <Route path="/health" element={<HealthPage />} />
        </Route>
      </Route>

      {/* Admin routes */}
      <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
        <Route element={<Layout />}>
          <Route path="/" element={<AdminDashboardPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/shippers" element={<ShippersPage />} />
          <Route path="/incidents" element={<IncidentsPage />} />
        </Route>
      </Route>

      {/* Shipper routes */}
      <Route element={<ProtectedRoute allowedRoles={['SHIPPER']} />}>
        <Route element={<Layout />}>
          <Route path="/my-orders" element={<ShipperOrdersPage />} />
        </Route>
      </Route>

      <Route
        path="*"
        element={
          <Navigate
            to={user ? (user.role === 'SHIPPER' ? '/my-orders' : '/') : '/login'}
            replace
          />
        }
      />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
