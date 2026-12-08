import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { useBranding } from '../context/BrandingContext.tsx';
import { BrandMark } from './BrandMark.tsx';

export function ForcePasswordChange() {
  const { branding } = useBranding();
  const { user, changePassword, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await changePassword(currentPassword, newPassword);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        <BrandMark />
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-700">
            <KeyRound className="w-4 h-4" />
            <span>Temporary Password Update Required</span>
          </div>
          <h1 className="text-2xl font-display font-bold text-slate-950">
            Set Your New Password
          </h1>
          <p className="text-sm text-slate-600">
            Signed in as <span className="font-semibold text-slate-900">{user?.username}</span>. For security, you must replace your temporary password before opening your dashboard.
          </p>
        </div>

        {error && (
          <div role="alert" className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="fpc-current" className="block text-sm font-medium text-slate-800">
              Current Temporary Password
            </label>
            <input
              id="fpc-current"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="fpc-new" className="block text-sm font-medium text-slate-800">
              New Password (minimum 8 characters)
            </label>
            <input
              id="fpc-new"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="fpc-confirm" className="block text-sm font-medium text-slate-800">
              Confirm New Password
            </label>
            <input
              id="fpc-confirm"
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 px-4 text-sm font-semibold text-white rounded-lg min-h-[44px] disabled:opacity-50"
              style={{ backgroundColor: branding.primaryColor || '#102A43' }}
            >
              {submitting ? 'Updating...' : 'Update Password'}
            </button>
            <button
              type="button"
              onClick={() => logout()}
              className="py-2.5 px-4 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 min-h-[44px]"
            >
              Sign Out
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
