import React from 'react';
import {
  Plus,
  IndianRupee,
  CheckCircle2,
  Clock,
  ArrowRight,
  Building2,
  FileText,
  TrendingUp,
  Users,
} from 'lucide-react';
import { ACCENT_PALETTES } from '../data/initialData';
import { formatCurrency } from '../utils/calculations';
import { PortfolioComparisonChart, PaymentBreakdownDonut } from './Charts';

export function OverviewView({
  siteName,
  siteTagline,
  portfolio,
  currency,
  canEdit = true,
  isAdmin = false,
  onOpenAdminUsers,
  onSelectCompany,
  onAddCompany,
  onQuickAddInvoice,
  onQuickAddSellingTo,
}) {
  const { companySummaries, totals } = portfolio;

  return (
    <div>
      <div className="topbar">
        <div className="topbar-title-group">
          <h1>
            <TrendingUp size={24} color="#4f46e5" />
            {siteName} — Command Overview
            {!canEdit && (
              <span className="tag-chip" style={{ background: '#fffbeb', color: '#b45309' }}>
                View Only
              </span>
            )}
          </h1>
          <p>
            {siteTagline} · Automated Remaining &amp; Total Payment Tracker across all companies
          </p>
        </div>
        {(canEdit || isAdmin) && (
          <div className="topbar-actions">
            {isAdmin && (
              <button type="button" className="btn" onClick={onOpenAdminUsers}>
                <Users size={16} /> Users &amp; Rights
              </button>
            )}
            {canEdit && (
              <button type="button" className="btn btn-primary" onClick={onAddCompany}>
                <Plus size={16} /> Add New Company
              </button>
            )}
          </div>
        )}
      </div>

      {/* Portfolio KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Total Amount to be Paid</span>
            <div className="kpi-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
              <IndianRupee size={18} />
            </div>
          </div>
          <p className="kpi-value">{formatCurrency(totals.combinedToBePaid, currency)}</p>
          <div className="kpi-sub">
            <span>Invoices: {formatCurrency(totals.invoiceToBePaid, currency)}</span>
            <span>Selling: {formatCurrency(totals.sellingToBePaid, currency)}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Automated Total Payment</span>
            <div className="kpi-icon" style={{ background: '#ecfdf5', color: '#059669' }}>
              <CheckCircle2 size={18} />
            </div>
          </div>
          <p className="kpi-value" style={{ color: '#059669' }}>
            {formatCurrency(totals.combinedPayment, currency)}
          </p>
          <div className="kpi-sub">
            <span>{totals.combinedCompletionPct}% overall settled</span>
            <span>{companySummaries.length} companies</span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${totals.combinedCompletionPct}%`, background: '#059669' }}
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
            style={{ color: totals.combinedRemaining > 0 ? '#d97706' : '#059669' }}
          >
            {formatCurrency(totals.combinedRemaining, currency)}
          </p>
          <div className="kpi-sub">
            <span>Invoices Bal: {formatCurrency(totals.invoiceRemaining, currency)}</span>
            <span>Selling Bal: {formatCurrency(totals.sellingRemaining, currency)}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Active Companies &amp; Buyers</span>
            <div className="kpi-icon" style={{ background: '#f0fdfa', color: '#0d9488' }}>
              <Building2 size={18} />
            </div>
          </div>
          <p className="kpi-value">{companySummaries.length} Companies</p>
          <div className="kpi-sub">
            <span>{totals.invoiceCount} monthly invoices</span>
            <span>{totals.sellingBuyerCount} selling-to buyers</span>
          </div>
        </div>
      </div>

      {/* Live Portfolio Comparison Charts */}
      <div className="charts-grid">
        <PortfolioComparisonChart companySummaries={companySummaries} currency={currency} />
        <PaymentBreakdownDonut
          totalPaid={totals.combinedPayment}
          totalRemaining={totals.combinedRemaining}
          completionPct={totals.combinedCompletionPct}
          currency={currency}
          title="All-Company Settlement"
        />
      </div>

      {/* Company Cards Grid (Classic Papers, Viva Boards, + any added companies) */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
            Partner Companies ({companySummaries.length})
          </h2>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: '#64748b' }}>
            Click any company to manage monthly invoices, Selling To companies, and live payment charts
          </p>
        </div>
        {canEdit && (
          <button type="button" className="btn btn-sm" onClick={onAddCompany}>
            <Plus size={14} /> Add Company
          </button>
        )}
      </div>

      <div className="company-cards-grid">
        {companySummaries.map(({ company, invoiceStats, sellingStats, combinedStats }) => {
          const palette =
            ACCENT_PALETTES.find((p) => p.id === company.accent) || ACCENT_PALETTES[0];
          return (
            <div
              key={company.id}
              className="company-overview-card"
              onClick={() => onSelectCompany(company.id)}
              style={{ borderTop: `4px solid ${palette.primary}` }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>{company.name}</h3>
                  <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>{company.category}</div>
                </div>
                <span
                  className="tag-chip"
                  style={{ background: palette.soft, color: palette.primary }}
                >
                  {combinedStats.completionPct}% Paid
                </span>
              </div>

              <div className="buyer-metrics-strip" style={{ padding: '14px 0 10px', borderBottom: 'none' }}>
                <div className="buyer-metric-box">
                  <span>To be Paid</span>
                  <strong>{formatCurrency(combinedStats.totalToBePaid, currency)}</strong>
                </div>
                <div className="buyer-metric-box">
                  <span>Payment Done</span>
                  <strong style={{ color: '#059669' }}>
                    {formatCurrency(combinedStats.totalPayment, currency)}
                  </strong>
                </div>
                <div className="buyer-metric-box">
                  <span>Remaining</span>
                  <strong style={{ color: combinedStats.totalRemaining > 0 ? '#d97706' : '#059669' }}>
                    {formatCurrency(combinedStats.totalRemaining, currency)}
                  </strong>
                </div>
              </div>

              <div className="progress-track" style={{ marginTop: 2, marginBottom: 12 }}>
                <div
                  className="progress-fill"
                  style={{ width: `${combinedStats.completionPct}%`, background: palette.primary }}
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 12,
                  color: '#475569',
                  marginBottom: 14,
                }}
              >
                <span>
                  <FileText size={13} style={{ verticalAlign: -2 }} /> {invoiceStats.count} Invoices
                </span>
                <span>
                  <Building2 size={13} style={{ verticalAlign: -2 }} /> {sellingStats.buyerCount}{' '}
                  Selling-To Buyers
                </span>
              </div>

              <div
                style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}
                onClick={(e) => e.stopPropagation()}
              >
                {canEdit && (
                  <>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => onQuickAddInvoice(company)}
                    >
                      <Plus size={13} /> Invoice
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onQuickAddSellingTo(company)}
                    >
                      <Plus size={13} /> Selling To
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ marginLeft: 'auto' }}
                  onClick={() => onSelectCompany(company.id)}
                >
                  Open <ArrowRight size={13} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
