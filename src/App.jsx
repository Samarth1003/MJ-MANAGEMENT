import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Plus,
  Settings,
  Menu,
  X,
  Building2,
  CheckCircle2,
  LogOut,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { ACCENT_PALETTES, createDefaultData } from './data/initialData';
import { formatCurrency, makeId, summarizePortfolio } from './utils/calculations';
import { OverviewView } from './components/OverviewView';
import { CompanyView } from './components/CompanyView';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AdminUsersModal } from './components/AdminUsersModal';
import {
  CompanyModal,
  LedgerEntryModal,
  RecordPaymentModal,
  SellingToModal,
  SettingsModal,
} from './components/Modals';

const STORAGE_KEY = 'mj_trading_hub_ledger_v1';

function getInitialRoute() {
  const hash = window.location.hash || '';
  if (hash.startsWith('#/company/')) {
    return hash.replace('#/company/', '').trim() || 'overview';
  }
  return 'overview';
}

export default function App() {
  const defaultMeta = useMemo(() => createDefaultData(), []);
  return (
    <ProtectedRoute siteName={defaultMeta.siteName} siteTagline={defaultMeta.siteTagline}>
      {({ user, isCloudAuth, onLogout }) => (
        <TradingDashboard user={user} isCloudAuth={isCloudAuth} onLogout={onLogout} />
      )}
    </ProtectedRoute>
  );
}

function TradingDashboard({ user, isCloudAuth, onLogout }) {
  const canEdit = user ? Boolean(user.canEdit) : true;
  const isAdmin = user?.role === 'admin';
  const [data, setData] = useState(() => {
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && Array.isArray(parsed.companies) && parsed.companies.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore invalid cache
    }
    return createDefaultData();
  });

  const [selectedView, setSelectedViewState] = useState(() => getInitialRoute()); // 'overview' | companyId
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState(isCloudAuth ? 'Syncing cloud...' : 'Ready');
  const [toast, setToast] = useState(null);
  const [modal, setModal] = useState(null);
  const hydratedRef = useRef(false);
  const serverApiAvailableRef = useRef(false);

  const setSelectedView = (view) => {
    setSelectedViewState(view);
    const nextHash = view === 'overview' ? '#/overview' : `#/company/${view}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
  };

  useEffect(() => {
    const onHashChange = () => setSelectedViewState(getInitialRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2600);
  };

  // Load persisted data from shared /api/ledger when authenticated, or browser storage in open preview
  useEffect(() => {
    let active = true;

    if (isCloudAuth && user) {
      (async () => {
        try {
          const res = await fetch('/api/ledger', { credentials: 'include' });
          const payload = await res.json().catch(() => null);
          if (!active) return;

          if (!res.ok) {
            setSyncStatus('Cloud load error');
            hydratedRef.current = true;
            return;
          }

          if (payload?.storageMode === 'browser') {
            serverApiAvailableRef.current = false;
            setSyncStatus(canEdit ? 'Saved in browser' : 'View Only (Browser)');
          } else if (payload?.exists && payload.data && Array.isArray(payload.data.companies)) {
            serverApiAvailableRef.current = true;
            setData(payload.data);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(payload.data));
            setSyncStatus(canEdit ? 'Cloud synced' : 'Cloud synced (View Only)');
          } else if (canEdit) {
            serverApiAvailableRef.current = true;
            const putRes = await fetch('/api/ledger', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify(data),
            });
            if (!active) return;
            setSyncStatus(putRes.ok ? 'Cloud synced' : 'Cloud sync pending');
          } else {
            setSyncStatus('Cloud synced (View Only)');
          }
        } catch {
          if (active) setSyncStatus('Offline mode');
        } finally {
          hydratedRef.current = true;
        }
      })();
      return () => {
        active = false;
      };
    }

    setSyncStatus('Saved in browser');
    hydratedRef.current = true;
    return () => {
      active = false;
    };
  }, [isCloudAuth, user?.email, canEdit]);

  // Auto-save whenever data changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota errors
    }

    if (!hydratedRef.current || !isCloudAuth || !user || !canEdit || !serverApiAvailableRef.current) return;

    setSyncStatus('Syncing...');
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/ledger', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(data),
        });
        const body = await res.json().catch(() => null);
        if (body?.storageMode === 'browser') {
          setSyncStatus('Saved in browser');
        } else {
          setSyncStatus(res.ok ? 'Cloud synced' : 'Cloud sync error');
        }
      } catch {
        setSyncStatus('Cloud sync error');
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [data, isCloudAuth, user?.email, canEdit]);

  const portfolio = useMemo(() => summarizePortfolio(data.companies), [data.companies]);

  const activeCompany = useMemo(
    () => data.companies.find((c) => c.id === selectedView) || null,
    [data.companies, selectedView]
  );

  const updateCompany = (companyId, updater) => {
    setData((prev) => ({
      ...prev,
      companies: prev.companies.map((c) => (c.id === companyId ? updater(c) : c)),
    }));
  };

  // Company handlers
  const handleSaveCompany = (form, editingCompany) => {
    if (editingCompany) {
      updateCompany(editingCompany.id, (c) => ({ ...c, ...form }));
      showToast(`Updated ${form.name}`);
    } else {
      const newCompany = {
        id: makeId('comp'),
        ...form,
        invoices: [],
        sellingTo: [],
      };
      setData((prev) => ({ ...prev, companies: [...prev.companies, newCompany] }));
      setSelectedView(newCompany.id);
      showToast(`Added company: ${form.name}`);
    }
    setModal(null);
  };

  const handleDeleteCompany = (company) => {
    if (!window.confirm(`Remove "${company.name}" and all its invoices?`)) return;
    setData((prev) => ({
      ...prev,
      companies: prev.companies.filter((c) => c.id !== company.id),
    }));
    setSelectedView('overview');
    showToast(`Removed ${company.name}`);
  };

  // Monthly Invoice handlers
  const suggestInvoiceNo = (company) => {
    const prefix = company.name
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 3);
    const num = String((company.invoices?.length || 0) + 1).padStart(3, '0');
    return `${prefix || 'INV'}-2026-${num}`;
  };

  const handleSaveInvoice = (companyId, form, editingInv) => {
    updateCompany(companyId, (c) => {
      if (editingInv) {
        return {
          ...c,
          invoices: c.invoices.map((inv) =>
            inv.id === editingInv.id ? { ...inv, ...form } : inv
          ),
        };
      }
      const newInv = {
        id: makeId('inv'),
        ...form,
        payments:
          form.paymentAmount > 0
            ? [
                {
                  id: makeId('pay'),
                  date: form.date,
                  amount: form.paymentAmount,
                  mode: 'Initial',
                  note: 'Recorded at invoice creation',
                },
              ]
            : [],
      };
      return { ...c, invoices: [newInv, ...(c.invoices || [])] };
    });
    showToast(editingInv ? `Updated ${form.invoiceNo}` : `Added invoice ${form.invoiceNo}`);
    setModal(null);
  };

  const handleDeleteInvoice = (companyId, invoiceId) => {
    if (!window.confirm('Delete this monthly invoice?')) return;
    updateCompany(companyId, (c) => ({
      ...c,
      invoices: (c.invoices || []).filter((inv) => inv.id !== invoiceId),
    }));
    showToast('Invoice deleted');
  };

  const handleRecordInvoicePayment = (companyId, invoiceId, payment) => {
    updateCompany(companyId, (c) => ({
      ...c,
      invoices: (c.invoices || []).map((inv) => {
        if (inv.id !== invoiceId) return inv;
        const nextPaid = Number(inv.paymentAmount || 0) + payment.amount;
        return {
          ...inv,
          paymentAmount: nextPaid,
          payments: [...(inv.payments || []), { id: makeId('pay'), ...payment }],
        };
      }),
    }));
    showToast(`Recorded payment of ${formatCurrency(payment.amount, data.currency)}`);
    setModal(null);
  };

  // Selling To handlers
  const handleSaveSellingTo = (companyId, form, editingBuyer) => {
    updateCompany(companyId, (c) => {
      if (editingBuyer) {
        return {
          ...c,
          sellingTo: (c.sellingTo || []).map((b) =>
            b.id === editingBuyer.id ? { ...b, ...form } : b
          ),
        };
      }
      const newBuyer = {
        id: makeId('st'),
        ...form,
        entries: [],
      };
      return { ...c, sellingTo: [...(c.sellingTo || []), newBuyer] };
    });
    showToast(editingBuyer ? `Updated ${form.name}` : `Added Selling To buyer: ${form.name}`);
    setModal(null);
  };

  const handleDeleteSellingTo = (companyId, buyerId) => {
    if (!window.confirm('Remove this Selling To company and its sales entries?')) return;
    updateCompany(companyId, (c) => ({
      ...c,
      sellingTo: (c.sellingTo || []).filter((b) => b.id !== buyerId),
    }));
    showToast('Buyer company removed');
  };

  const handleSaveSellingEntry = (companyId, buyerId, form, editingEntry) => {
    updateCompany(companyId, (c) => ({
      ...c,
      sellingTo: (c.sellingTo || []).map((b) => {
        if (b.id !== buyerId) return b;
        if (editingEntry) {
          return {
            ...b,
            entries: (b.entries || []).map((e) =>
              e.id === editingEntry.id ? { ...e, ...form } : e
            ),
          };
        }
        const newEntry = {
          id: makeId('ste'),
          ...form,
          payments:
            form.paymentAmount > 0
              ? [
                  {
                    id: makeId('sp'),
                    date: form.date,
                    amount: form.paymentAmount,
                    mode: 'Initial',
                    note: 'Initial payment',
                  },
                ]
              : [],
        };
        return { ...b, entries: [newEntry, ...(b.entries || [])] };
      }),
    }));
    showToast(editingEntry ? `Updated ${form.invoiceNo}` : `Added sale ${form.invoiceNo}`);
    setModal(null);
  };

  const handleDeleteSellingEntry = (companyId, buyerId, entryId) => {
    if (!window.confirm('Delete this sale entry?')) return;
    updateCompany(companyId, (c) => ({
      ...c,
      sellingTo: (c.sellingTo || []).map((b) =>
        b.id === buyerId
          ? { ...b, entries: (b.entries || []).filter((e) => e.id !== entryId) }
          : b
      ),
    }));
    showToast('Sale entry removed');
  };

  const handleRecordSellingPayment = (companyId, buyerId, entryId, payment) => {
    updateCompany(companyId, (c) => ({
      ...c,
      sellingTo: (c.sellingTo || []).map((b) => {
        if (b.id !== buyerId) return b;
        return {
          ...b,
          entries: (b.entries || []).map((e) => {
            if (e.id !== entryId) return e;
            return {
              ...e,
              paymentAmount: Number(e.paymentAmount || 0) + payment.amount,
              payments: [...(e.payments || []), { id: makeId('sp'), ...payment }],
            };
          }),
        };
      }),
    }));
    showToast(`Payment received: ${formatCurrency(payment.amount, data.currency)}`);
    setModal(null);
  };

  // Settings & Backup
  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mj-trading-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported JSON backup');
  };

  const handleImportJson = (parsed) => {
    if (!parsed || !Array.isArray(parsed.companies)) {
      alert('Invalid backup structure.');
      return;
    }
    setData(parsed);
    setSelectedView('overview');
    setModal(null);
    showToast('Backup restored successfully');
  };

  const handleResetDemo = () => {
    if (!window.confirm('Reset to default Classic Papers & Viva Boards sample data?')) return;
    setData(createDefaultData());
    setSelectedView('overview');
    setModal(null);
    showToast('Default data restored');
  };

  const initials = data.siteName
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <>
      <div className="mobile-bar">
        <button
          type="button"
          className="btn btn-sm"
          style={{ background: '#1e293b', color: '#fff', borderColor: '#334155' }}
          onClick={() => setSidebarOpen((v) => !v)}
        >
          {sidebarOpen ? <X size={16} /> : <Menu size={16} />} Menu
        </button>
        <strong className="brand-font">{data.siteName}</strong>
        {canEdit ? (
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => setModal({ type: 'company' })}
          >
            <Plus size={14} /> Company
          </button>
        ) : (
          <span className="tag-chip" style={{ background: '#1e293b', color: '#fde68a' }}>
            View Only
          </span>
        )}
      </div>

      <div className="app-shell">
        <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
          <div className="brand-card">
            <div className="brand-top">
              <div className="brand-logo">{initials || 'MJ'}</div>
              <div style={{ minWidth: 0 }}>
                <h2 className="brand-title">{data.siteName}</h2>
                <p className="brand-sub">{data.siteTagline}</p>
              </div>
            </div>
          </div>

          <button
            type="button"
            className={`nav-item ${selectedView === 'overview' ? 'active' : ''}`}
            onClick={() => {
              setSelectedView('overview');
              setSidebarOpen(false);
            }}
          >
            <span className="nav-item-left">
              <LayoutDashboard size={16} />
              <span className="nav-company-name">All Companies Overview</span>
            </span>
            <span className="nav-badge">{data.companies.length}</span>
          </button>

          <div className="nav-section-label">
            <span>Trading Companies</span>
            <Building2 size={13} />
          </div>

          {portfolio.companySummaries.map(({ company, combinedStats }) => {
            const palette =
              ACCENT_PALETTES.find((p) => p.id === company.accent) || ACCENT_PALETTES[0];
            return (
              <button
                key={company.id}
                type="button"
                className={`nav-item ${selectedView === company.id ? 'active' : ''}`}
                onClick={() => {
                  setSelectedView(company.id);
                  setSidebarOpen(false);
                }}
              >
                <span className="nav-item-left">
                  <span className="nav-dot" style={{ background: palette.primary }} />
                  <span className="nav-company-name">{company.name}</span>
                </span>
                <span className="nav-badge">{combinedStats.completionPct}%</span>
              </button>
            );
          })}

          {canEdit && (
            <button
              type="button"
              className="btn-add-company-side"
              onClick={() => {
                setModal({ type: 'company' });
                setSidebarOpen(false);
              }}
            >
              <Plus size={15} /> Add More Company
            </button>
          )}

          <div className="sidebar-footer">
            <div className="sync-pill">
              <span className="sync-dot" />
              <span>{syncStatus}</span>
            </div>
            {isCloudAuth && user && (
              <div className="sync-pill" style={{ color: '#cbd5e1', justifyContent: 'space-between' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden' }}>
                  <ShieldCheck size={14} color="#10b981" style={{ flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {user.email}
                  </span>
                </span>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    padding: '2px 6px',
                    borderRadius: 6,
                    background:
                      user.role === 'admin'
                        ? 'rgba(99, 102, 241, 0.35)'
                        : user.role === 'editor'
                          ? 'rgba(16, 185, 129, 0.25)'
                          : 'rgba(245, 158, 11, 0.25)',
                    color: '#fff',
                    flexShrink: 0,
                    textTransform: 'uppercase',
                  }}
                >
                  {user.role}
                </span>
              </div>
            )}
            {isAdmin && (
              <button
                type="button"
                className="nav-item"
                onClick={() => {
                  setModal({ type: 'admin-users' });
                  setSidebarOpen(false);
                }}
              >
                <span className="nav-item-left">
                  <Users size={16} />
                  <span>Manage Users &amp; Rights</span>
                </span>
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                className="nav-item"
                onClick={() => {
                  setModal({ type: 'settings' });
                  setSidebarOpen(false);
                }}
              >
                <span className="nav-item-left">
                  <Settings size={16} />
                  <span>Website Name &amp; Backup</span>
                </span>
              </button>
            )}
            {isCloudAuth && (
              <button
                type="button"
                className="nav-item"
                style={{ color: '#fda4af' }}
                onClick={onLogout}
              >
                <span className="nav-item-left">
                  <LogOut size={16} />
                  <span>Sign Out</span>
                </span>
              </button>
            )}
          </div>
        </aside>

        <main className="main-area">
          {activeCompany ? (
            <CompanyView
              company={activeCompany}
              currency={data.currency}
              canEdit={canEdit}
              onEditCompany={() => setModal({ type: 'company', company: activeCompany })}
              onDeleteCompany={() => handleDeleteCompany(activeCompany)}
              onAddInvoice={() => setModal({ type: 'invoice', company: activeCompany })}
              onEditInvoice={(inv) =>
                setModal({ type: 'invoice', company: activeCompany, entry: inv })
              }
              onDeleteInvoice={(invId) => handleDeleteInvoice(activeCompany.id, invId)}
              onPayInvoice={(inv) =>
                setModal({ type: 'pay-invoice', company: activeCompany, entry: inv })
              }
              onAddSellingTo={() => setModal({ type: 'selling-to', company: activeCompany })}
              onEditSellingTo={(buyer) =>
                setModal({ type: 'selling-to', company: activeCompany, buyer })
              }
              onDeleteSellingTo={(buyerId) => handleDeleteSellingTo(activeCompany.id, buyerId)}
              onAddSellingEntry={(buyer) =>
                setModal({ type: 'selling-entry', company: activeCompany, buyer })
              }
              onEditSellingEntry={(buyer, entry) =>
                setModal({ type: 'selling-entry', company: activeCompany, buyer, entry })
              }
              onDeleteSellingEntry={(buyerId, entryId) =>
                handleDeleteSellingEntry(activeCompany.id, buyerId, entryId)
              }
              onPaySellingEntry={(buyer, entry) =>
                setModal({ type: 'pay-selling', company: activeCompany, buyer, entry })
              }
            />
          ) : (
            <OverviewView
              siteName={data.siteName}
              siteTagline={data.siteTagline}
              portfolio={portfolio}
              currency={data.currency}
              canEdit={canEdit}
              isAdmin={isAdmin}
              onOpenAdminUsers={() => setModal({ type: 'admin-users' })}
              onSelectCompany={(id) => setSelectedView(id)}
              onAddCompany={() => setModal({ type: 'company' })}
              onQuickAddInvoice={(company) => setModal({ type: 'invoice', company })}
              onQuickAddSellingTo={(company) => setModal({ type: 'selling-to', company })}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      {modal?.type === 'company' && (
        <CompanyModal
          initial={modal.company}
          onClose={() => setModal(null)}
          onSave={(form) => handleSaveCompany(form, modal.company)}
        />
      )}

      {modal?.type === 'invoice' && (
        <LedgerEntryModal
          mode="invoice"
          company={modal.company}
          initial={modal.entry}
          suggestedNo={suggestInvoiceNo(modal.company)}
          currency={data.currency}
          onClose={() => setModal(null)}
          onSave={(form) => handleSaveInvoice(modal.company.id, form, modal.entry)}
        />
      )}

      {modal?.type === 'pay-invoice' && (
        <RecordPaymentModal
          entry={modal.entry}
          label={modal.company.name}
          currency={data.currency}
          onClose={() => setModal(null)}
          onRecord={(payment) =>
            handleRecordInvoicePayment(modal.company.id, modal.entry.id, payment)
          }
        />
      )}

      {modal?.type === 'selling-to' && (
        <SellingToModal
          initial={modal.buyer}
          companyName={modal.company.name}
          onClose={() => setModal(null)}
          onSave={(form) => handleSaveSellingTo(modal.company.id, form, modal.buyer)}
        />
      )}

      {modal?.type === 'selling-entry' && (
        <LedgerEntryModal
          mode="selling-entry"
          company={modal.company}
          buyerName={modal.buyer.name}
          initial={modal.entry}
          suggestedNo={`SELL-${String((modal.buyer.entries?.length || 0) + 101)}`}
          currency={data.currency}
          onClose={() => setModal(null)}
          onSave={(form) =>
            handleSaveSellingEntry(modal.company.id, modal.buyer.id, form, modal.entry)
          }
        />
      )}

      {modal?.type === 'pay-selling' && (
        <RecordPaymentModal
          entry={modal.entry}
          label={`${modal.company.name} → ${modal.buyer.name}`}
          currency={data.currency}
          onClose={() => setModal(null)}
          onRecord={(payment) =>
            handleRecordSellingPayment(modal.company.id, modal.buyer.id, modal.entry.id, payment)
          }
        />
      )}

      {modal?.type === 'admin-users' && isAdmin && (
        <AdminUsersModal onClose={() => setModal(null)} onToast={showToast} />
      )}

      {modal?.type === 'settings' && (
        <SettingsModal
          siteName={data.siteName}
          siteTagline={data.siteTagline}
          currency={data.currency}
          onClose={() => setModal(null)}
          onSaveSettings={(settings) => {
            setData((prev) => ({ ...prev, ...settings }));
            setModal(null);
            showToast('Website settings updated');
          }}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          onResetDemo={handleResetDemo}
        />
      )}

      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 20,
            right: 20,
            background: '#0f172a',
            color: '#fff',
            padding: '10px 16px',
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.25)',
            zIndex: 1200,
          }}
        >
          <CheckCircle2 size={16} color="#10b981" />
          {toast}
        </div>
      )}
    </>
  );
}
