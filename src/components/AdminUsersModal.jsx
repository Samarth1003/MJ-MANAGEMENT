import React, { useEffect, useState } from 'react';
import { X, UserPlus, Trash2, Shield, Eye, Pencil } from 'lucide-react';

export function AdminUsersModal({ onClose, onToast }) {
  const [users, setUsers] = useState([]);
  const [canManageInApp, setCanManageInApp] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('viewer'); // 'editor' | 'viewer'

  const loadUsers = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/users', { credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load users');
      setUsers(data.users || []);
      setCanManageInApp(data.canManageInApp !== false);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleAddUser = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: email.trim().toLowerCase(), name: name.trim(), role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add user');
      setEmail('');
      setName('');
      setRole('viewer');
      onToast?.(`Access granted to ${data.user.email} (${data.user.role})`);
      await loadUsers();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (user, nextRole) => {
    setError('');
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: user.email,
          name: user.name,
          role: nextRole,
          isActive: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update rights');
      onToast?.(`Updated ${user.email} to ${nextRole}`);
      await loadUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (user) => {
    if (!window.confirm(`Remove login access for ${user.email}?`)) return;
    setError('');
    try {
      const res = await fetch('/api/admin/users', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: user.email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to remove user');
      onToast?.(`Removed ${user.email}`);
      await loadUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-card" style={{ maxWidth: 640 }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Shield size={18} color="#4f46e5" /> Manage Users &amp; Edit Rights
          </h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p style={{ margin: 0, fontSize: 13, color: '#475569' }}>
            Only emails listed below can request an OTP from your Admin email. Choose whether each person has <strong>Edit Rights</strong> or <strong>View Only</strong> access.
          </p>

          {error && <div className="auth-alert auth-alert-error" style={{ marginBottom: 0 }}>{error}</div>}

          {!canManageInApp ? (
            <div className="auth-alert" style={{ background: '#f8fafc', border: '1px solid #cbd5e1', color: '#334155', marginBottom: 0 }}>
              Running in <strong>Simple Gmail-Only Mode</strong> (no database). To add or change Editors / Viewers, update <code>EDITOR_EMAILS</code> and <code>VIEWER_EMAILS</code> in Vercel Environment Variables (comma-separated).
            </div>
          ) : (
            <form
              onSubmit={handleAddUser}
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 12,
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div className="form-grid-2">
                <div className="field">
                  <label>User Email ID *</label>
                  <input
                    type="email"
                    required
                    className="input"
                    placeholder="staff@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Name (Optional)</label>
                  <input
                    className="input"
                    placeholder="e.g. Rahul Accounts"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <select className="select" value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="viewer">View Only (Cannot Edit)</option>
                  <option value="editor">Editor (Can Add, Edit &amp; Pay)</option>
                  <option value="admin">Co-Admin (Full Access)</option>
                </select>
                <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                  <UserPlus size={14} /> {saving ? 'Adding...' : 'Grant Access'}
                </button>
              </div>
            </form>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {loading ? (
              <div style={{ fontSize: 13, color: '#64748b', padding: 12 }}>Loading users...</div>
            ) : (
              users.map((u) => (
                <div
                  key={u.email}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap',
                    padding: '10px 12px',
                    border: '1px solid #e2e8f0',
                    borderRadius: 10,
                    background: '#fff',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                      {u.email}
                      {u.isPrimaryAdmin && (
                        <span className="tag-chip" style={{ marginLeft: 8, background: '#eef2ff', color: '#4338ca' }}>
                          Primary Admin
                        </span>
                      )}
                    </div>
                    {u.name && <div style={{ fontSize: 12, color: '#64748b' }}>{u.name}</div>}
                  </div>

                  {u.isPrimaryAdmin ? (
                    <span className="status-badge status-paid">Full Admin</span>
                  ) : u.fromEnv ? (
                    <span className={`status-badge ${u.role === 'editor' ? 'status-paid' : 'status-partial'}`}>
                      {u.role === 'editor' ? 'Can Edit (.env)' : 'View Only (.env)'}
                    </span>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${u.role === 'viewer' ? 'btn-primary' : ''}`}
                        onClick={() => handleRoleChange(u, 'viewer')}
                        title="View Only"
                      >
                        <Eye size={13} /> View Only
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${u.role === 'editor' ? 'btn-emerald' : ''}`}
                        onClick={() => handleRoleChange(u, 'editor')}
                        title="Can Edit"
                      >
                        <Pencil size={13} /> Can Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        onClick={() => handleDelete(u)}
                        title="Remove user"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
