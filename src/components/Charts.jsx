import React, { useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import { formatCurrency } from '../utils/calculations';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler
);

export function CompanyLiveChart({ monthlySeries, currency, companyName }) {
  const [scope, setScope] = useState('combined'); // 'invoices' | 'selling' | 'combined'
  const [chartType, setChartType] = useState('bar'); // 'bar' | 'line'

  const labels = monthlySeries.map((m) => m.label);

  const payableData = monthlySeries.map((m) => {
    if (scope === 'invoices') return m.invoiceToBePaid;
    if (scope === 'selling') return m.sellingToBePaid;
    return m.totalToBePaid;
  });

  const paidData = monthlySeries.map((m) => {
    if (scope === 'invoices') return m.invoicePaid;
    if (scope === 'selling') return m.sellingPaid;
    return m.totalPaid;
  });

  const remainingData = monthlySeries.map((m) => {
    if (scope === 'invoices') return m.invoiceRemaining;
    if (scope === 'selling') return m.sellingRemaining;
    return m.totalRemaining;
  });

  const data = {
    labels: labels.length ? labels : ['No Data'],
    datasets: [
      {
        label: 'Amount to be Paid',
        data: payableData.length ? payableData : [0],
        backgroundColor: chartType === 'bar' ? 'rgba(79, 70, 229, 0.85)' : 'rgba(79, 70, 229, 0.14)',
        borderColor: '#4f46e5',
        borderWidth: 2,
        borderRadius: 6,
        tension: 0.32,
        fill: chartType === 'line',
      },
      {
        label: 'Payment Amount',
        data: paidData.length ? paidData : [0],
        backgroundColor: chartType === 'bar' ? 'rgba(5, 150, 105, 0.85)' : 'rgba(5, 150, 105, 0.15)',
        borderColor: '#059669',
        borderWidth: 2,
        borderRadius: 6,
        tension: 0.32,
        fill: chartType === 'line',
      },
      {
        label: 'Remaining Payment',
        data: remainingData.length ? remainingData : [0],
        backgroundColor: chartType === 'bar' ? 'rgba(217, 119, 6, 0.8)' : 'rgba(217, 119, 6, 0.12)',
        borderColor: '#d97706',
        borderWidth: 2,
        borderRadius: 6,
        tension: 0.32,
        fill: false,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 400 },
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        position: 'top',
        labels: { usePointStyle: true, boxWidth: 8, font: { size: 12, weight: '600' } },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(ctx.raw, currency)}`,
        },
      },
    },
    scales: {
      x: { grid: { display: false } },
      y: {
        beginAtZero: true,
        ticks: {
          callback: (val) => formatCurrency(val, currency),
        },
        grid: { color: '#f1f5f9' },
      },
    },
  };

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h3 className="card-title">
            Live Payment Chart — {companyName}
          </h3>
          <p className="card-subtitle">
            Real-time monthly Amount to be Paid vs Payment Amount &amp; Remaining
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <div className="pill-tabs">
            <button
              type="button"
              className={`pill-tab ${scope === 'combined' ? 'active' : ''}`}
              onClick={() => setScope('combined')}
            >
              Both
            </button>
            <button
              type="button"
              className={`pill-tab ${scope === 'invoices' ? 'active' : ''}`}
              onClick={() => setScope('invoices')}
            >
              Invoices
            </button>
            <button
              type="button"
              className={`pill-tab ${scope === 'selling' ? 'active' : ''}`}
              onClick={() => setScope('selling')}
            >
              Selling To
            </button>
          </div>
          <div className="pill-tabs">
            <button
              type="button"
              className={`pill-tab ${chartType === 'bar' ? 'active' : ''}`}
              onClick={() => setChartType('bar')}
            >
              Bar
            </button>
            <button
              type="button"
              className={`pill-tab ${chartType === 'line' ? 'active' : ''}`}
              onClick={() => setChartType('line')}
            >
              Line
            </button>
          </div>
        </div>
      </div>
      <div className="card-body" style={{ height: 300 }}>
        {chartType === 'bar' ? <Bar data={data} options={options} /> : <Line data={data} options={options} />}
      </div>
    </div>
  );
}

export function PaymentBreakdownDonut({ totalPaid, totalRemaining, completionPct, currency, title }) {
  const hasValues = totalPaid > 0 || totalRemaining > 0;
  const data = {
    labels: ['Payment Done', 'Remaining Payment'],
    datasets: [
      {
        data: hasValues ? [totalPaid, totalRemaining] : [0, 1],
        backgroundColor: hasValues ? ['#059669', '#f59e0b'] : ['#e2e8f0', '#e2e8f0'],
        borderColor: '#ffffff',
        borderWidth: 3,
        hoverOffset: 6,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '70%',
    plugins: {
      legend: {
        position: 'bottom',
        labels: { usePointStyle: true, padding: 14, font: { size: 12, weight: '600' } },
      },
      tooltip: {
        callbacks: {
          label: (ctx) =>
            hasValues ? `${ctx.label}: ${formatCurrency(ctx.raw, currency)}` : 'No entries yet',
        },
      },
    },
  };

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h3 className="card-title">{title || 'Payment Settlement Ratio'}</h3>
          <p className="card-subtitle">Automated Paid vs Remaining split</p>
        </div>
      </div>
      <div className="card-body" style={{ height: 300, position: 'relative' }}>
        <Doughnut data={data} options={options} />
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '44%',
            transform: 'translate(-50%, -50%)',
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          <div style={{ fontSize: 26, fontWeight: 800, color: '#0f172a' }}>{completionPct}%</div>
          <div style={{ fontSize: 11.5, fontWeight: 600, color: '#64748b' }}>Paid</div>
        </div>
      </div>
    </div>
  );
}

export function PortfolioComparisonChart({ companySummaries, currency }) {
  const [mode, setMode] = useState('invoices'); // 'invoices' | 'selling' | 'combined'

  const labels = companySummaries.map((item) => item.company.name);

  const pickStats = (item) => {
    if (mode === 'invoices') return item.invoiceStats;
    if (mode === 'selling') return item.sellingStats;
    return item.combinedStats;
  };

  const data = {
    labels,
    datasets: [
      {
        label: 'Amount to be Paid',
        data: companySummaries.map((item) => pickStats(item).totalToBePaid),
        backgroundColor: 'rgba(79, 70, 229, 0.85)',
        borderRadius: 6,
      },
      {
        label: 'Payment Amount',
        data: companySummaries.map((item) => pickStats(item).totalPayment),
        backgroundColor: 'rgba(5, 150, 105, 0.85)',
        borderRadius: 6,
      },
      {
        label: 'Remaining Payment',
        data: companySummaries.map((item) => pickStats(item).totalRemaining),
        backgroundColor: 'rgba(217, 119, 6, 0.85)',
        borderRadius: 6,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 400 },
    plugins: {
      legend: {
        position: 'top',
        labels: { usePointStyle: true, font: { size: 12, weight: '600' } },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(ctx.raw, currency)}`,
        },
      },
    },
    scales: {
      x: { grid: { display: false } },
      y: {
        beginAtZero: true,
        ticks: { callback: (v) => formatCurrency(v, currency) },
        grid: { color: '#f1f5f9' },
      },
    },
  };

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h3 className="card-title">Live Company Comparison — Amount to be Paid vs Payment Amount</h3>
          <p className="card-subtitle">
            Compare Classic Papers, Viva Boards, and all added companies side-by-side
          </p>
        </div>
        <div className="pill-tabs">
          <button
            type="button"
            className={`pill-tab ${mode === 'invoices' ? 'active' : ''}`}
            onClick={() => setMode('invoices')}
          >
            Monthly Invoices
          </button>
          <button
            type="button"
            className={`pill-tab ${mode === 'selling' ? 'active' : ''}`}
            onClick={() => setMode('selling')}
          >
            Selling To
          </button>
          <button
            type="button"
            className={`pill-tab ${mode === 'combined' ? 'active' : ''}`}
            onClick={() => setMode('combined')}
          >
            Combined
          </button>
        </div>
      </div>
      <div className="card-body" style={{ height: 300 }}>
        <Bar data={data} options={options} />
      </div>
    </div>
  );
}
