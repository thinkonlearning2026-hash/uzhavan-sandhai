import { Route, Routes, useLocation } from 'react-router-dom';
import { Header, BottomTabBar } from './components/Header';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { SelectCategoryPage } from './pages/SelectCategoryPage';
import { StorefrontPage } from './pages/StorefrontPage';
import { BrowsePage } from './pages/BrowsePage';
import { ProductPage } from './pages/ProductPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { OrdersListPage } from './pages/OrdersListPage';
import { ProfilePage } from './pages/ProfilePage';

function App() {
  const location = useLocation();
  // The category picker is a chrome-free landing moment, same as login —
  // neither shows the generic header/search bar or bottom tab bar.
  const isChromeFree = location.pathname === '/login' || location.pathname === '/';

  if (isChromeFree) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<SelectCategoryPage />} />
      </Routes>
    );
  }

  // The storefront builds its own folder-tab header (to match the shop's
  // design), so it skips the generic site header — but still keeps the
  // bottom tab bar like every other page in this shell.
  const isShop = location.pathname === '/shop';

  return (
    <div className="min-h-screen bg-offwhite">
      {!isShop && <Header />}
      <main>
        <Routes>
          <Route path="/shop" element={<StorefrontPage />} />
          <Route path="/search" element={<BrowsePage />} />
          <Route path="/product/:slug" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route
            path="/checkout"
            element={
              <ProtectedRoute>
                <CheckoutPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <OrdersListPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/:id"
            element={
              <ProtectedRoute>
                <OrderTrackingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </main>
      <BottomTabBar />
    </div>
  );
}

export default App;
