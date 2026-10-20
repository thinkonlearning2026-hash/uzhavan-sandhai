import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { token, user } = useAuth();

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (user && !['ADMIN', 'STAFF'].includes(user.role)) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Access restricted</h1>
          <p className="mt-2 text-sm text-gray-500">
            This dashboard is for store admins and staff only. Your account role is {user.role}.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
