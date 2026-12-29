import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Orders from './pages/Orders';
import Products from './pages/Products';
import DailyPrices from './pages/DailyPrices';
import Categories from './pages/Categories';
import Inventory from './pages/Inventory';
import Riders from './pages/Riders';
import Coupons from './pages/Coupons';
import Banners from './pages/Banners';
import Notifications from './pages/Notifications';
import SalesManagement from './pages/SalesManagement';
import Reports from './pages/Reports';
import Staff from './pages/Staff';
import Stores from './pages/Stores';
import Settings from './pages/Settings';
import Profile from './pages/Profile';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="orders" element={<Orders />} />
        <Route path="products" element={<Products />} />
        <Route path="daily-prices" element={<DailyPrices />} />
        <Route path="categories" element={<Categories />} />
        <Route path="inventory" element={<Inventory />} />
        <Route path="riders" element={<Riders />} />
        <Route path="coupons" element={<Coupons />} />
        <Route path="banners" element={<Banners />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="sales" element={<SalesManagement />} />
        <Route path="reports" element={<Reports />} />
        <Route path="staff" element={<Staff />} />
        <Route path="stores" element={<Stores />} />
        <Route path="settings" element={<Settings />} />
        <Route path="profile" element={<Profile />} />
      </Route>
    </Routes>
  );
}
