import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { useBranding } from '../context/BrandingContext.tsx';
import { navigateTo } from '../lib/router.ts';
import { BrandMark } from './BrandMark.tsx';

interface LoginFormProps {
  mode?: 'user' | 'admin';
  onSuccess?: () => void;
}

export function LoginForm({ mode = 'user', onSuccess }: LoginFormProps) {
  const { branding } = useBranding();
  const { login, register, bootstrapAdmin, adminStatus } = useAuth();

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [portalMode, setPortalMode] = useState<'user' | 'admin'>(mode);
  const [username, setUsername] = useState(mode === 'admin' ? adminStatus.defaultUsername : '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [requireFirstChange, setRequireFirstChange] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isAdminBootstrap = portalMode === 'admin' && adminStatus.needsBootstrap;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (isAdminBootstrap) {
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        await bootstrapAdmin(username.trim() || adminStatus.defaultUsername, password, requireFirstChange);
        if (onSuccess) onSuccess();
        else navigateTo('/admin/dashboard');
        return;
      }

      if (portalMode === 'user' && tab === 'register') {
        const created = await register({
          username: username.trim(),
          password,
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
        });
        if (onSuccess) onSuccess();
        else navigateTo(created.role === 'ADMIN' ? '/admin/dashboard' : '/user/dashboard');
        return;
      }

      const loggedUser = await login(
        username.trim(),
        password,
        portalMode === 'admin' ? 'ADMIN' : undefined
      );
      if (onSuccess) {
        onSuccess();
      } else {
        navigateTo(loggedUser.role === 'ADMIN' ? '/admin/dashboard' : '/user/dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication error.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        <div className="space-y-2">
          <BrandMark />
          <h1 className="text-2xl font-display font-bold text-slate-950 pt-2">
            {isAdminBootstrap
              ? 'First-Run Administrator Setup'
              : portalMode === 'admin'
              ? 'Administrator Sign In'
              : tab === 'register'
              ? 'Create User Account'
              : 'User Dashboard Sign In'}
          </h1>
          <p className="text-sm text-slate-600">
            {isAdminBootstrap
              ? 'Claim the single administrator account to initialize the GURYASAMO system.'
              : portalMode === 'admin'
              ? 'Restricted access for the system administrator.'
              : 'Sign in with your username and password to manage saved properties and inquiries.'}
          </p>
        </div>

        {/* Portal switch */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setPortalMode('user');
              setError('');
            }}
            className={`flex-1 py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
              portalMode === 'user' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            User / Agent Portal
          </button>
          <button
            type="button"
            onClick={() => {
              setPortalMode('admin');
              setTab('login');
              setUsername((prev) => prev || adminStatus.defaultUsername);
              setError('');
            }}
            className={`flex-1 py-2 px-3 text-xs font-semibold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 ${
              portalMode === 'admin' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Administrator
          </button>
        </div>

        {portalMode === 'user' && (
          <div className="flex border-b border-slate-200 text-sm font-medium">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
              }}
              className={`pb-2.5 px-4 border-b-2 transition-colors ${
                tab === 'login' ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-500'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError('');
              }}
              className={`pb-2.5 px-4 border-b-2 transition-colors ${
                tab === 'register' ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-500'
              }`}
            >
              Register Account
            </button>
          </div>
        )}

        {error && (
          <div role="alert" className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="auth-username" className="block text-sm font-medium text-slate-800">
              Username
            </label>
            <input
              id="auth-username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={portalMode === 'admin' ? adminStatus.defaultUsername : 'Enter your username'}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          {portalMode === 'user' && tab === 'register' && (
            <>
              <div className="space-y-1.5">
                <label htmlFor="auth-fullname" className="block text-sm font-medium text-slate-800">
                  Full Name
                </label>
                <input
                  id="auth-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ahmed Mohamed Hassan"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="auth-phone" className="block text-sm font-medium text-slate-800">
                    Phone
                  </label>
                  <input
                    id="auth-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+252 61 ..."
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="auth-email" className="block text-sm font-medium text-slate-800">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.so"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="block text-sm font-medium text-slate-800">
              {isAdminBootstrap ? 'Set Administrator Password' : 'Password'}
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPass ? 'text' : 'password'}
                required
                minLength={isAdminBootstrap || tab === 'register' ? 8 : 1}
                autoComplete={tab === 'register' || isAdminBootstrap ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <button
                type="button"
                aria-label={showPass ? 'Hide password' : 'Show password'}
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 p-1"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {isAdminBootstrap && (
            <>
              <div className="space-y-1.5">
                <label htmlFor="auth-confirm-pass" className="block text-sm font-medium text-slate-800">
                  Confirm Password
                </label>
                <input
                  id="auth-confirm-pass"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireFirstChange}
                  onChange={(e) => setRequireFirstChange(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Treat as temporary password and prompt for update after sign-in
              </label>
            </>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white rounded-lg inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-50 min-h-[44px]"
            style={{ backgroundColor: branding.primaryColor || '#102A43' }}
          >
            <Lock className="w-4 h-4" />
            {submitting
              ? 'Verifying...'
              : isAdminBootstrap
              ? 'Initialize Administrator'
              : portalMode === 'user' && tab === 'register'
              ? 'Create Account'
              : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
