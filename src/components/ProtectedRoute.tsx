import { ShieldAlert } from 'lucide-react';
import React, { useEffect } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { navigateTo } from '../lib/router.ts';
import { ForcePasswordChange } from './ForcePasswordChange.tsx';
import { LoginForm } from './LoginForm.tsx';

interface ProtectedRouteProps {
  requireAdmin?: boolean;
  children: React.ReactNode;
}

export function ProtectedRoute({ requireAdmin = false, children }: ProtectedRouteProps) {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (user && requireAdmin && user.role !== 'ADMIN') {
      const timer = window.setTimeout(() => {
        navigateTo('/user/dashboard');
      }, 2200);
      return () => window.clearTimeout(timer);
    }
  }, [user, requireAdmin]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-sm text-slate-500">
        Loading workspace...
      </div>
    );
  }

  if (!user) {
    return <LoginForm mode={requireAdmin ? 'admin' : 'user'} />;
  }

  if (user.mustChangePassword) {
    return <ForcePasswordChange />;
  }

  if (requireAdmin && user.role !== 'ADMIN') {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-slate-50 px-4">
        <div className="max-w-md w-full bg-white border border-red-200 rounded-xl p-8 space-y-4">
          <div className="inline-flex items-center gap-2 text-red-700 font-semibold text-sm">
            <ShieldAlert className="w-5 h-5" />
            <span>Access Denied</span>
          </div>
          <h1 className="text-xl font-display font-bold text-slate-950">
            Administrator Access Required
          </h1>
          <p className="text-sm text-slate-600">
            Your account does not have administrator permissions. You are being redirected to your user dashboard.
          </p>
          <button
            type="button"
            onClick={() => navigateTo('/user/dashboard')}
            className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg"
          >
            Go to User Dashboard
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
