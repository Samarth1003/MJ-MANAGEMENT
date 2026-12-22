import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Plus,
  Settings,
  Menu,
  X,
  Building2,
  CheckCircle2,
} from 'lucide-react';
import { ACCENT_PALETTES, createDefaultData } from './data/initialData';
import { formatCurrency, makeId, summarizePortfolio } from './utils/calculations';
import { OverviewView } from './components/OverviewView';
import { CompanyView } from './components/CompanyView';
import {
  CompanyModal,
  LedgerEntryModal,
  RecordPaymentModal,
  SellingToModal,
  SettingsModal,
} from './components/Modals';

const STORAGE_KEY = 'mj_trading_hub_ledger_v1';

export default function App() {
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

  const [selectedView, setSelectedView] = useState('overview'); // 'overview' | companyId
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState('Ready');
  const [toast, setToast] = useState(null);
  const [modal, setModal] = useState(null);
  const hydratedRef = useRef(false);
  const serverApiAvailableRef = useRef(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2600);
  };

  // Load persisted server data on startup if a Node backend is present
  useEffect(() => {
    let active = true;
    fetch('/api/data')
      .then((res) => {
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) return null;
        serverApiAvailableRef.current = true;
        return res.json();
      })
      .then((payload) => {
        if (!active) return;
        if (payload?.exists && payload.data && Array.isArray(payload.data.companies)) {
          setData(payload.data);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(payload.data));
          setSyncStatus('Synced with server');
        } else {
          setSyncStatus(serverApiAvailableRef.current ? 'Auto-saved' : 'Saved in browser');
        }
      })
      .catch(() => {
        if (active) setSyncStatus('Saved in browser');
      })
      .finally(() => {
        hydratedRef.current = true;
      });
    return () => {
      active = false;
    };
  }, []);

  // Auto-save whenever data changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota errors
    }

    if (!hydratedRef.current || !serverApiAvailableRef.current) return;
    const timer = setTimeout(() => {
      fetch('/api/data', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
        .then((res) => {
          if (res.ok) setSyncStatus('Synced with server');
        })
        .catch(() => {
          setSyncStatus('Saved in browser');
        });
    }, 250);

    return () => clearTimeout(timer);
  }, [data]);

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
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={() => setModal({ type: 'company' })}
        >
          <Plus size={14} /> Company
        </button>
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

          <div className="sidebar-footer">
            <div className="sync-pill">
              <span className="sync-dot" />
              <span>{syncStatus}</span>
            </div>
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
          </div>
        </aside>

        <main className="main-area">
          {activeCompany ? (
            <CompanyView
              company={activeCompany}
              currency={data.currency}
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
