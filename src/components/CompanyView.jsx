import React, { useMemo, useState } from 'react';
import {
  Plus,
  IndianRupee,
  CheckCircle2,
  Clock,
  Users,
  FileText,
  Pencil,
  Trash2,
  Wallet,
  Calendar,
  Search,
  Building2,
  Printer,
} from 'lucide-react';
import { ACCENT_PALETTES } from '../data/initialData';
import {
  computeEntryMetrics,
  formatCurrency,
  formatMonthLabel,
  summarizeCompany,
  summarizeEntries,
} from '../utils/calculations';
import { CompanyLiveChart, PaymentBreakdownDonut } from './Charts';

function StatusBadge({ status }) {
  const cls =
    status === 'Paid'
      ? 'status-paid'
      : status === 'Partial'
        ? 'status-partial'
        : status === 'Advance'
          ? 'status-advance'
          : 'status-pending';
  return <span className={`status-badge ${cls}`}>{status}</span>;
}

export function CompanyView({
  company,
  currency,
  canEdit = true,
  onEditCompany,
  onDeleteCompany,
  onAddInvoice,
  onEditInvoice,
  onDeleteInvoice,
  onPayInvoice,
  onAddSellingTo,
  onEditSellingTo,
  onDeleteSellingTo,
  onAddSellingEntry,
  onEditSellingEntry,
  onDeleteSellingEntry,
  onPaySellingEntry,
}) {
  const [activeTab, setActiveTab] = useState('invoices'); // 'invoices' | 'selling' | 'monthly'
  const [monthFilter, setMonthFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const palette = ACCENT_PALETTES.find((p) => p.id === company.accent) || ACCENT_PALETTES[0];
  const summary = useMemo(() => summarizeCompany(company), [company]);
  const { invoiceStats, sellingStats, combinedStats, monthlySeries } = summary;

  const buyerLookup = useMemo(() => {
    const map = new Map();
    for (const b of company.sellingTo || []) {
      map.set(b.id, b.name);
    }
    return map;
  }, [company.sellingTo]);

  const availableMonths = useMemo(() => {
    const set = new Set((company.invoices || []).map((inv) => inv.month).filter(Boolean));
    return Array.from(set).sort().reverse();
  }, [company.invoices]);

  const filteredInvoices = useMemo(() => {
    return (company.invoices || [])
      .filter((inv) => {
        if (monthFilter !== 'ALL' && inv.month !== monthFilter) return false;
        const metrics = computeEntryMetrics(inv);
        if (statusFilter !== 'ALL' && metrics.status !== statusFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          const buyer = buyerLookup.get(inv.sellingToId) || '';
          const match =
            inv.invoiceNo?.toLowerCase().includes(q) ||
            inv.description?.toLowerCase().includes(q) ||
            buyer.toLowerCase().includes(q) ||
            inv.notes?.toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => (b.date || b.month || '').localeCompare(a.date || a.month || ''));
  }, [company.invoices, monthFilter, statusFilter, search, buyerLookup]);

  const filteredTotals = useMemo(() => summarizeEntries(filteredInvoices), [filteredInvoices]);

  return (
    <div>
      {/* Top Header */}
      <div className="topbar">
        <div className="topbar-title-group">
          <h1>
            <span
              style={{
                width: 14,
                height: 14,
                borderRadius: 99,
                background: palette.primary,
                display: 'inline-block',
              }}
            />
            {company.name}
            <span
              className="tag-chip"
              style={{ background: palette.soft, color: palette.primary, border: `1px solid ${palette.border}` }}
            >
              {company.category}
            </span>
          </h1>
          <p>
            {company.contactPerson ? `Contact: ${company.contactPerson}` : 'Trading Partner'}
            {company.phone ? ` · ${company.phone}` : ''}
            {company.gstin ? ` · GSTIN: ${company.gstin}` : ''}
          </p>
        </div>
        <div className="topbar-actions no-print">
          <button type="button" className="btn" onClick={() => window.print()}>
            <Printer size={15} /> Print Ledger
          </button>
          {canEdit ? (
            <>
              <button type="button" className="btn" onClick={onEditCompany}>
                <Pencil size={15} /> Edit Company
              </button>
              {company.id !== 'classic-papers' && company.id !== 'viva-boards' && (
                <button type="button" className="btn btn-danger-ghost" onClick={onDeleteCompany}>
                  <Trash2 size={15} /> Remove
                </button>
              )}
              <button type="button" className="btn btn-primary" onClick={onAddInvoice}>
                <Plus size={16} /> Add Monthly Invoice
              </button>
            </>
          ) : (
            <span className="tag-chip" style={{ background: '#fffbeb', color: '#b45309' }}>
              View Only
            </span>
          )}
        </div>
      </div>

      {/* Automated KPI Strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Invoices: Amount to be Paid</span>
            <div className="kpi-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
              <IndianRupee size={18} />
            </div>
          </div>
          <p className="kpi-value">{formatCurrency(invoiceStats.totalToBePaid, currency)}</p>
          <div className="kpi-sub">
            <span>{invoiceStats.count} monthly invoices</span>
            <span>Combined: {formatCurrency(combinedStats.totalToBePaid, currency)}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Total Payment Done</span>
            <div className="kpi-icon" style={{ background: '#ecfdf5', color: '#059669' }}>
              <CheckCircle2 size={18} />
            </div>
          </div>
          <p className="kpi-value" style={{ color: '#059669' }}>
            {formatCurrency(invoiceStats.totalPayment, currency)}
          </p>
          <div className="kpi-sub">
            <span>{invoiceStats.completionPct}% settled</span>
            <span>{invoiceStats.paidCount} fully paid</span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${invoiceStats.completionPct}%`, background: '#059669' }}
            />
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Automated Remaining Payment</span>
            <div className="kpi-icon" style={{ background: '#fffbeb', color: '#d97706' }}>
              <Clock size={18} />
            </div>
          </div>
          <p
            className="kpi-value"
            style={{ color: invoiceStats.totalRemaining > 0 ? '#d97706' : '#059669' }}
          >
            {formatCurrency(invoiceStats.totalRemaining, currency)}
          </p>
          <div className="kpi-sub">
            <span>{invoiceStats.partialCount + invoiceStats.pendingCount} open invoices</span>
            <span>Auto-updated live</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Selling To Companies</span>
            <div className="kpi-icon" style={{ background: palette.soft, color: palette.primary }}>
              <Users size={18} />
            </div>
          </div>
          <p className="kpi-value">{sellingStats.buyerCount} Buyers</p>
          <div className="kpi-sub">
            <span>Paid: {formatCurrency(sellingStats.totalPayment, currency)}</span>
            <span style={{ color: '#d97706', fontWeight: 700 }}>
              Bal: {formatCurrency(sellingStats.totalRemaining, currency)}
            </span>
          </div>
        </div>
      </div>

      {/* Live Charts Section */}
      <div className="charts-grid">
        <CompanyLiveChart
          monthlySeries={monthlySeries}
          currency={currency}
          companyName={company.name}
        />
        <PaymentBreakdownDonut
          totalPaid={combinedStats.totalPayment}
          totalRemaining={combinedStats.totalRemaining}
          completionPct={combinedStats.completionPct}
          currency={currency}
          title={`${company.name} Settlement`}
        />
      </div>

      {/* Main Module Tabs */}
      <div className="card">
        <div className="card-header">
          <div className="pill-tabs">
            <button
              type="button"
              className={`pill-tab ${activeTab === 'invoices' ? 'active' : ''}`}
              onClick={() => setActiveTab('invoices')}
            >
              <FileText size={14} /> Monthly Invoices ({company.invoices?.length || 0})
            </button>
            <button
              type="button"
              className={`pill-tab ${activeTab === 'selling' ? 'active' : ''}`}
              onClick={() => setActiveTab('selling')}
            >
              <Building2 size={14} /> Selling To Companies ({company.sellingTo?.length || 0})
            </button>
            <button
              type="button"
              className={`pill-tab ${activeTab === 'monthly' ? 'active' : ''}`}
              onClick={() => setActiveTab('monthly')}
            >
              <Calendar size={14} /> Monthly Automation Summary
            </button>
          </div>

          {canEdit && (
            <div style={{ display: 'flex', gap: 8 }}>
              {activeTab === 'selling' ? (
                <button type="button" className="btn btn-primary btn-sm" onClick={onAddSellingTo}>
                  <Plus size={14} /> Add Selling To Company
                </button>
              ) : (
                <button type="button" className="btn btn-primary btn-sm" onClick={onAddInvoice}>
                  <Plus size={14} /> Add Monthly Invoice
                </button>
              )}
            </div>
          )}
        </div>

        {/* TAB 1: MONTHLY INVOICES */}
        {activeTab === 'invoices' && (
          <>
            <div className="filter-bar">
              <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 320 }}>
                <Search
                  size={15}
                  style={{ position: 'absolute', left: 10, top: 10, color: '#94a3b8' }}
                />
                <input
                  className="input"
                  style={{ width: '100%', paddingLeft: 32 }}
                  placeholder="Search invoice no., item, buyer..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select
                className="select"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
              >
                <option value="ALL">All Months</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>
              <select
                className="select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="Paid">Paid</option>
                <option value="Partial">Partial</option>
                <option value="Pending">Pending</option>
              </select>
            </div>

            <div className="table-wrap">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Invoice No.</th>
                    <th>Month / Date</th>
                    <th>Material &amp; Selling To</th>
                    <th className="num-col">Amount to be Paid</th>
                    <th className="num-col">Payment Amount</th>
                    <th className="num-col">Remaining Payment</th>
                    <th>Status</th>
                    <th className="no-print" style={{ textAlign: 'right' }}>
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>
                        No monthly invoices match your filter. Click{' '}
                        <strong>+ Add Monthly Invoice</strong> to create one.
                      </td>
                    </tr>
                  ) : (
                    filteredInvoices.map((inv) => {
                      const m = computeEntryMetrics(inv);
                      const buyerName = inv.sellingToId ? buyerLookup.get(inv.sellingToId) : null;
                      return (
                        <tr key={inv.id}>
                          <td>
                            <div style={{ fontWeight: 700 }}>{inv.invoiceNo}</div>
                            {inv.payments?.length > 0 && (
                              <div style={{ fontSize: 11, color: '#64748b' }}>
                                {inv.payments.length} payment{inv.payments.length > 1 ? 's' : ''} logged
                              </div>
                            )}
                          </td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{formatMonthLabel(inv.month)}</div>
                            <div style={{ fontSize: 11.5, color: '#64748b' }}>{inv.date}</div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{inv.description}</div>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                              {buyerName && (
                                <span className="tag-chip">Selling To: {buyerName}</span>
                              )}
                              {inv.notes && (
                                <span style={{ fontSize: 11.5, color: '#64748b' }}>{inv.notes}</span>
                              )}
                            </div>
                          </td>
                          <td className="num-col" style={{ fontWeight: 700 }}>
                            {formatCurrency(m.payable, currency)}
                          </td>
                          <td className="num-col" style={{ fontWeight: 700, color: '#059669' }}>
                            {formatCurrency(m.paid, currency)}
                          </td>
                          <td
                            className="num-col"
                            style={{
                              fontWeight: 800,
                              color: m.remaining > 0 ? '#d97706' : '#059669',
                            }}
                          >
                            {formatCurrency(m.remaining, currency)}
                          </td>
                          <td>
                            <StatusBadge status={m.status} />
                          </td>
                          <td className="no-print" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                            {canEdit ? (
                              <div style={{ display: 'inline-flex', gap: 4 }}>
                                {m.remaining > 0 && (
                                  <button
                                    type="button"
                                    className="btn btn-emerald btn-sm"
                                    onClick={() => onPayInvoice(inv)}
                                    title="Record payment"
                                  >
                                    <Wallet size={13} /> Pay
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  onClick={() => onEditInvoice(inv)}
                                  title="Edit invoice"
                                >
                                  <Pencil size={14} />
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-danger-ghost btn-sm"
                                  onClick={() => onDeleteInvoice(inv.id)}
                                  title="Delete invoice"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            ) : (
                              <span style={{ fontSize: 11.5, color: '#94a3b8' }}>Read only</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {filteredInvoices.length > 0 && (
                  <tfoot>
                    <tr>
                      <td colSpan={3}>
                        Automated Total ({filteredInvoices.length} shown)
                      </td>
                      <td className="num-col">
                        {formatCurrency(filteredTotals.totalToBePaid, currency)}
                      </td>
                      <td className="num-col" style={{ color: '#059669' }}>
                        {formatCurrency(filteredTotals.totalPayment, currency)}
                      </td>
                      <td
                        className="num-col"
                        style={{
                          color: filteredTotals.totalRemaining > 0 ? '#d97706' : '#059669',
                        }}
                      >
                        {formatCurrency(filteredTotals.totalRemaining, currency)}
                      </td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </>
        )}

        {/* TAB 2: SELLING TO COMPANIES */}
        {activeTab === 'selling' && (
          <div className="card-body">
            {(company.sellingTo || []).length === 0 ? (
              <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>
                <p style={{ marginBottom: 12 }}>
                  No "Selling To" companies added under <strong>{company.name}</strong> yet.
                </p>
                {canEdit && (
                  <button type="button" className="btn btn-primary" onClick={onAddSellingTo}>
                    <Plus size={16} /> Add First Selling To Company
                  </button>
                )}
              </div>
            ) : (
              <div className="selling-grid">
                {company.sellingTo.map((buyer) => {
                  const bStats = summarizeEntries(buyer.entries || []);
                  return (
                    <div key={buyer.id} className="buyer-card">
                      <div className="buyer-card-head">
                        <div>
                          <div style={{ fontWeight: 800, fontSize: 15 }}>{buyer.name}</div>
                          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                            {buyer.contactPerson || 'Buyer'}
                            {buyer.city ? ` · ${buyer.city}` : ''}
                            {buyer.phone ? ` · ${buyer.phone}` : ''}
                          </div>
                        </div>
                        {canEdit && (
                          <div style={{ display: 'flex', gap: 4 }}>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => onEditSellingTo(buyer)}
                              title="Edit buyer"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-ghost btn-sm"
                              onClick={() => onDeleteSellingTo(buyer.id)}
                              title="Delete buyer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="buyer-metrics-strip">
                        <div className="buyer-metric-box">
                          <span>Amount to be Paid</span>
                          <strong>{formatCurrency(bStats.totalToBePaid, currency)}</strong>
                        </div>
                        <div className="buyer-metric-box">
                          <span>Payment Amount</span>
                          <strong style={{ color: '#059669' }}>
                            {formatCurrency(bStats.totalPayment, currency)}
                          </strong>
                        </div>
                        <div className="buyer-metric-box">
                          <span>Remaining</span>
                          <strong
                            style={{
                              color: bStats.totalRemaining > 0 ? '#d97706' : '#059669',
                            }}
                          >
                            {formatCurrency(bStats.totalRemaining, currency)}
                          </strong>
                        </div>
                      </div>

                      <div style={{ padding: '12px 14px', flex: 1 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            marginBottom: 8,
                          }}
                        >
                          <span style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>
                            Monthly Sales / Invoices ({buyer.entries?.length || 0})
                          </span>
                          {canEdit && (
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => onAddSellingEntry(buyer)}
                            >
                              <Plus size={13} /> Add Sale
                            </button>
                          )}
                        </div>

                        {(buyer.entries || []).length === 0 ? (
                          <div style={{ fontSize: 12.5, color: '#94a3b8', padding: '12px 0' }}>
                            No sales recorded yet for this buyer.
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {buyer.entries.map((entry) => {
                              const em = computeEntryMetrics(entry);
                              return (
                                <div
                                  key={entry.id}
                                  style={{
                                    border: '1px solid #e2e8f0',
                                    borderRadius: 10,
                                    padding: '10px 12px',
                                    background: '#f8fafc',
                                  }}
                                >
                                  <div
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      gap: 8,
                                      alignItems: 'center',
                                    }}
                                  >
                                    <div>
                                      <span style={{ fontWeight: 700, fontSize: 12.5 }}>
                                        {entry.invoiceNo}
                                      </span>{' '}
                                      <span style={{ fontSize: 11.5, color: '#64748b' }}>
                                        · {formatMonthLabel(entry.month)}
                                      </span>
                                    </div>
                                    <StatusBadge status={em.status} />
                                  </div>
                                  <div style={{ fontSize: 12.5, color: '#334155', margin: '4px 0 8px' }}>
                                    {entry.description}
                                  </div>
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: 8,
                                      flexWrap: 'wrap',
                                      fontSize: 12,
                                    }}
                                  >
                                    <div>
                                      Payable: <strong>{formatCurrency(em.payable, currency)}</strong> ·{' '}
                                      Paid:{' '}
                                      <strong style={{ color: '#059669' }}>
                                        {formatCurrency(em.paid, currency)}
                                      </strong>{' '}
                                      · Bal:{' '}
                                      <strong
                                        style={{ color: em.remaining > 0 ? '#d97706' : '#059669' }}
                                      >
                                        {formatCurrency(em.remaining, currency)}
                                      </strong>
                                    </div>
                                    {canEdit && (
                                      <div style={{ display: 'flex', gap: 4 }}>
                                        {em.remaining > 0 && (
                                          <button
                                            type="button"
                                            className="btn btn-emerald btn-sm"
                                            onClick={() => onPaySellingEntry(buyer, entry)}
                                          >
                                            Pay
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          className="btn btn-ghost btn-sm"
                                          onClick={() => onEditSellingEntry(buyer, entry)}
                                        >
                                          <Pencil size={12} />
                                        </button>
                                        <button
                                          type="button"
                                          className="btn btn-danger-ghost btn-sm"
                                          onClick={() => onDeleteSellingEntry(buyer.id, entry.id)}
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MONTHLY AUTOMATION SHEET */}
        {activeTab === 'monthly' && (
          <div className="table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th className="num-col">Invoices Payable</th>
                  <th className="num-col">Invoices Paid</th>
                  <th className="num-col">Invoices Remaining</th>
                  <th className="num-col">Selling To Payable</th>
                  <th className="num-col">Selling To Paid</th>
                  <th className="num-col">Selling To Remaining</th>
                  <th className="num-col">Combined Remaining</th>
                </tr>
              </thead>
              <tbody>
                {monthlySeries.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>
                      No monthly records yet.
                    </td>
                  </tr>
                ) : (
                  monthlySeries.map((row) => (
                    <tr key={row.monthKey}>
                      <td style={{ fontWeight: 700 }}>{row.label}</td>
                      <td className="num-col">{formatCurrency(row.invoiceToBePaid, currency)}</td>
                      <td className="num-col" style={{ color: '#059669', fontWeight: 600 }}>
                        {formatCurrency(row.invoicePaid, currency)}
                      </td>
                      <td
                        className="num-col"
                        style={{ color: row.invoiceRemaining > 0 ? '#d97706' : '#059669', fontWeight: 700 }}
                      >
                        {formatCurrency(row.invoiceRemaining, currency)}
                      </td>
                      <td className="num-col">{formatCurrency(row.sellingToBePaid, currency)}</td>
                      <td className="num-col" style={{ color: '#059669', fontWeight: 600 }}>
                        {formatCurrency(row.sellingPaid, currency)}
                      </td>
                      <td
                        className="num-col"
                        style={{ color: row.sellingRemaining > 0 ? '#d97706' : '#059669', fontWeight: 700 }}
                      >
                        {formatCurrency(row.sellingRemaining, currency)}
                      </td>
                      <td
                        className="num-col"
                        style={{ color: row.totalRemaining > 0 ? '#d97706' : '#059669', fontWeight: 800 }}
                      >
                        {formatCurrency(row.totalRemaining, currency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {monthlySeries.length > 0 && (
                <tfoot>
                  <tr>
                    <td>Grand Total</td>
                    <td className="num-col">{formatCurrency(invoiceStats.totalToBePaid, currency)}</td>
                    <td className="num-col" style={{ color: '#059669' }}>
                      {formatCurrency(invoiceStats.totalPayment, currency)}
                    </td>
                    <td className="num-col" style={{ color: '#d97706' }}>
                      {formatCurrency(invoiceStats.totalRemaining, currency)}
                    </td>
                    <td className="num-col">{formatCurrency(sellingStats.totalToBePaid, currency)}</td>
                    <td className="num-col" style={{ color: '#059669' }}>
                      {formatCurrency(sellingStats.totalPayment, currency)}
                    </td>
                    <td className="num-col" style={{ color: '#d97706' }}>
                      {formatCurrency(sellingStats.totalRemaining, currency)}
                    </td>
                    <td className="num-col" style={{ color: '#d97706' }}>
                      {formatCurrency(combinedStats.totalRemaining, currency)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
