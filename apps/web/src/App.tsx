import { Route, Routes, useLocation } from 'react-router-dom';
import { Header, BottomTabBar } from './components/Header';
import { Footer } from './components/Footer';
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
import { WishlistPage } from './pages/WishlistPage';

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

  return (
    <div className="min-h-screen bg-offwhite">
      <Header />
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
            path="/wishlist"
            element={
              <ProtectedRoute>
                <WishlistPage />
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
      <Footer />
      <BottomTabBar />
    </div>
  );
}

export default App;
