import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { StoreProvider } from './lib/store';
import { ScaleProvider } from './lib/scale';
import Layout from './components/Layout';
import Login from './pages/Login';
import Billing from './pages/Billing';
import BillsHistory from './pages/BillsHistory';
import Returns from './pages/Returns';
import Shift from './pages/Shift';
import Settings from './pages/Settings';

function RequireAuth({ children }: { children: JSX.Element }) {
  const { token } = useAuth();
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  const { token } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={token ? <Navigate to="/billing" replace /> : <Login />} />

      <Route
        path="/"
        element={
          <RequireAuth>
            <StoreProvider>
              <ScaleProvider>
                <Layout />
              </ScaleProvider>
            </StoreProvider>
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="/billing" replace />} />
        <Route path="billing" element={<Billing />} />
        <Route path="bills" element={<BillsHistory />} />
        <Route path="returns" element={<Returns />} />
        <Route path="shift" element={<Shift />} />
        <Route path="settings" element={<Settings />} />
      </Route>

      <Route path="*" element={<Navigate to="/billing" replace />} />
    </Routes>
  );
}
