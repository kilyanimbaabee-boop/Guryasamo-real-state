import { KeyRound, Plus, Search, ShieldOff, Trash2, UserCheck, UserX } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useBranding } from '../../context/BrandingContext.tsx';
import type { User } from '../../types.ts';

export function AdminUsersSection() {
  const { apiFetch } = useAuth();
  const { branding } = useBranding();
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  // Create form
  const [username, setUsername] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'USER' | 'AGENT'>('USER');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Edit / Reset password modal inline
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [resetPass, setResetPass] = useState('');

  const loadUsers = useCallback(async (q = search) => {
    const res = await apiFetch(`/api/admin/users?search=${encodeURIComponent(q)}`);
    if (res.ok) {
      const d = (await res.json()) as { users: User[] };
      setUsers(d.users);
    }
  }, [apiFetch, search]);

  useEffect(() => {
    loadUsers('');
  }, [loadUsers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const res = await apiFetch('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({ username, temporaryPassword, fullName, email, phone, role }),
    });
    const d = (await res.json()) as { user?: User; error?: string };
    if (!res.ok) {
      setError(d.error || 'Failed to create user.');
      return;
    }
    setNotice(`Created ${d.user?.username} (${d.user?.role}). They must change their temporary password on first login.`);
    setShowCreate(false);
    setUsername('');
    setTemporaryPassword('');
    setFullName('');
    setEmail('');
    setPhone('');
    loadUsers();
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    const res = await apiFetch(`/api/admin/users/${editingUser.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        username: editingUser.username,
        fullName: editingUser.fullName,
        email: editingUser.email,
        phone: editingUser.phone,
        role: editingUser.role,
        status: editingUser.status,
      }),
    });
    if (res.ok) {
      setEditingUser(null);
      loadUsers();
    }
  };

  const toggleStatus = async (u: User) => {
    const next = u.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const res = await apiFetch(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) loadUsers();
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setError('');
    const res = await apiFetch(`/api/admin/users/${resetTarget.id}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ temporaryPassword: resetPass }),
    });
    const d = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(d.error || 'Failed to reset password.');
      return;
    }
    setNotice(`Password reset for ${resetTarget.username}. Temporary password change required at next login.`);
    setResetTarget(null);
    setResetPass('');
    loadUsers();
  };

  const handleDelete = async (id: string) => {
    const res = await apiFetch(`/api/admin/users/${id}`, { method: 'DELETE' });
    if (res.ok) loadUsers();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-bold text-slate-950">User Management</h2>
          <p className="text-sm text-slate-600">
            Create standard user or agent accounts, assign temporary passwords, reset credentials, and manage account status.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowCreate((v) => !v);
            setError('');
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white rounded-lg whitespace-nowrap shrink-0"
          style={{ backgroundColor: branding.primaryColor || '#102A43' }}
        >
          <Plus className="w-4 h-4" />
          Create User
        </button>
      </div>

      {notice && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-display font-bold text-slate-950">New User Account</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Username</label>
              <input type="text" required value={username} onChange={(e) => setUsername(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Temporary Password (min 8 chars)</label>
              <input type="text" required minLength={8} value={temporaryPassword} onChange={(e) => setTemporaryPassword(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Role (Single-Admin Locked)</label>
              <select value={role} onChange={(e) => setRole(e.target.value as 'USER' | 'AGENT')} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="USER">USER</option>
                <option value="AGENT">AGENT</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button type="submit" className="px-4 py-2 text-sm font-semibold text-white rounded-lg" style={{ backgroundColor: branding.primaryColor || '#102A43' }}>
              Save User
            </button>
            <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm text-slate-600">
              Cancel
            </button>
          </div>
        </form>
      )}

      {editingUser && (
        <form onSubmit={handleSaveEdit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-display font-bold text-slate-950">Edit User: {editingUser.username}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input type="text" value={editingUser.fullName} onChange={(e) => setEditingUser({ ...editingUser, fullName: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input type="email" value={editingUser.email} onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
              <input type="tel" value={editingUser.phone} onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg">Update User</button>
            <button type="button" onClick={() => setEditingUser(null)} className="px-4 py-2 text-sm text-slate-600">Cancel</button>
          </div>
        </form>
      )}

      {resetTarget && (
        <form onSubmit={handleResetPassword} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-display font-bold text-slate-950">Reset Password for {resetTarget.username}</h3>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              required
              minLength={8}
              value={resetPass}
              onChange={(e) => setResetPass(e.target.value)}
              placeholder="Enter new temporary password (min 8 chars)"
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg">
              Confirm Reset
            </button>
            <button type="button" onClick={() => setResetTarget(null)} className="px-4 py-2 text-sm text-slate-600">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Search bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadUsers(search);
        }}
        className="flex items-center gap-2 max-w-md"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search username, full name, or email..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          />
        </div>
        <button type="submit" className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-lg bg-white hover:bg-slate-50">
          Search
        </button>
      </form>

      {/* Users Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
            <tr>
              <th className="py-3 px-4">Username</th>
              <th className="py-3 px-4">Full Name</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-500">
                  No standard user accounts created yet.
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-semibold text-slate-900">{u.username}</td>
                  <td className="py-3 px-4 text-slate-600">
                    <div>{u.fullName || '—'}</div>
                    <div className="text-xs text-slate-400">{u.email || u.phone}</div>
                  </td>
                  <td className="py-3 px-4 text-xs font-mono-num text-slate-700">{u.role}</td>
                  <td className="py-3 px-4 text-xs font-medium">
                    <span className={u.status === 'ACTIVE' ? 'text-emerald-700' : 'text-red-600'}>
                      {u.status}
                    </span>
                    {u.mustChangePassword && (
                      <span className="text-slate-400 ml-1">· Temp Password</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingUser(u)}
                        className="px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        title={u.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        onClick={() => toggleStatus(u)}
                        className="p-1.5 text-slate-700 hover:bg-slate-100 rounded"
                      >
                        {u.status === 'ACTIVE' ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4 text-emerald-700" />}
                      </button>
                      <button
                        type="button"
                        title="Reset temporary password"
                        onClick={() => setResetTarget(u)}
                        className="p-1.5 text-slate-700 hover:bg-slate-100 rounded"
                      >
                        <KeyRound className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        title="Revoke active sessions"
                        onClick={async () => {
                          await apiFetch(`/api/admin/users/${u.id}/revoke-sessions`, { method: 'POST' });
                          setNotice(`Sessions revoked for ${u.username}.`);
                        }}
                        className="p-1.5 text-slate-700 hover:bg-slate-100 rounded"
                      >
                        <ShieldOff className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        title="Delete user"
                        onClick={() => handleDelete(u.id)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
