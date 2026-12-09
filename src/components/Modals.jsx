import React, { useState } from 'react';
import { X, CheckCircle2, Download, Upload, RotateCcw } from 'lucide-react';
import { ACCENT_PALETTES } from '../data/initialData';
import {
  computeEntryMetrics,
  formatCurrency,
  getCurrentMonth,
  getTodayIso,
  toNumber,
} from '../utils/calculations';

function ModalFrame({ title, onClose, children, footer }) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-card" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{title}</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>
        {children}
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function CompanyModal({ initial, onClose, onSave }) {
  const [form, setForm] = useState({
    name: initial?.name || '',
    category: initial?.category || '',
    contactPerson: initial?.contactPerson || '',
    phone: initial?.phone || '',
    gstin: initial?.gstin || '',
    accent: initial?.accent || 'indigo',
    notes: initial?.notes || '',
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSave({
      ...form,
      name: form.name.trim(),
      category: form.category.trim() || 'Trading & Supply',
    });
  };

  return (
    <ModalFrame title={initial ? `Edit ${initial.name}` : 'Add New Trading Company'} onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className="modal-body">
          <div className="field">
            <label>Company Name *</label>
            <input
              className="input"
              required
              placeholder="e.g., Star Laminates, Supreme Papers"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              autoFocus
            />
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label>Category / Material Type</label>
              <input
                className="input"
                placeholder="e.g., Kraft Paper, Plywood, Boards"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Theme Color</label>
              <select
                className="select"
                value={form.accent}
                onChange={(e) => setForm({ ...form, accent: e.target.value })}
              >
                {ACCENT_PALETTES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label>Contact Person</label>
              <input
                className="input"
                placeholder="Name"
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Phone Number</label>
              <input
                className="input"
                placeholder="+91 ..."
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label>GSTIN (Optional)</label>
            <input
              className="input"
              placeholder="27XXXXX0000X1Z5"
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
            />
          </div>

          <div className="field">
            <label>Notes</label>
            <textarea
              className="textarea"
              rows={2}
              placeholder="Payment terms, supply notes..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {initial ? 'Save Company' : 'Add Company'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function SellingToModal({ initial, companyName, onClose, onSave }) {
  const [form, setForm] = useState({
    name: initial?.name || '',
    contactPerson: initial?.contactPerson || '',
    phone: initial?.phone || '',
    city: initial?.city || '',
    gstin: initial?.gstin || '',
    notes: initial?.notes || '',
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSave({
      ...form,
      name: form.name.trim(),
    });
  };

  return (
    <ModalFrame
      title={initial ? `Edit Buyer — ${initial.name}` : `Add "Selling To" Company (${companyName})`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <div className="modal-body">
          <div className="field">
            <label>Buyer / Selling-To Company Name *</label>
            <input
              className="input"
              required
              placeholder="e.g., Apex Packaging Pvt Ltd"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              autoFocus
            />
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label>Contact Person</label>
              <input
                className="input"
                placeholder="Contact name"
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Phone</label>
              <input
                className="input"
                placeholder="+91 ..."
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label>City / Location</label>
              <input
                className="input"
                placeholder="e.g., Mumbai, Pune"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>
            <div className="field">
              <label>GSTIN (Optional)</label>
              <input
                className="input"
                placeholder="Optional"
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
              />
            </div>
          </div>

          <div className="field">
            <label>Notes</label>
            <textarea
              className="textarea"
              rows={2}
              placeholder="Credit days, regular items..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {initial ? 'Update Buyer' : 'Add Selling To Company'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function LedgerEntryModal({
  mode, // 'invoice' | 'selling-entry'
  company,
  buyerName,
  initial,
  suggestedNo,
  currency,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState({
    invoiceNo: initial?.invoiceNo || suggestedNo || '',
    month: initial?.month || getCurrentMonth(),
    date: initial?.date || getTodayIso(),
    description: initial?.description || '',
    sellingToId: initial?.sellingToId || '',
    amountToBePaid: initial ? String(initial.amountToBePaid) : '',
    paymentAmount: initial ? String(initial.paymentAmount) : '0',
    notes: initial?.notes || '',
  });

  const preview = computeEntryMetrics({
    amountToBePaid: form.amountToBePaid,
    paymentAmount: form.paymentAmount,
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.invoiceNo.trim()) return;
    onSave({
      invoiceNo: form.invoiceNo.trim(),
      month: form.month || getCurrentMonth(),
      date: form.date || getTodayIso(),
      description: form.description.trim() || 'Monthly Trading Supply',
      sellingToId: mode === 'invoice' ? form.sellingToId : undefined,
      amountToBePaid: Math.max(0, toNumber(form.amountToBePaid)),
      paymentAmount: Math.max(0, toNumber(form.paymentAmount)),
      notes: form.notes.trim(),
    });
  };

  const title =
    mode === 'invoice'
      ? initial
        ? `Edit Monthly Invoice — ${initial.invoiceNo}`
        : `Add Monthly Invoice (${company.name})`
      : initial
        ? `Edit Sale Entry — ${initial.invoiceNo}`
        : `Add Monthly Sale (${buyerName})`;

  return (
    <ModalFrame title={title} onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className="modal-body">
          <div className="form-grid-2">
            <div className="field">
              <label>Invoice / Ref No. *</label>
              <input
                className="input"
                required
                value={form.invoiceNo}
                onChange={(e) => setForm({ ...form, invoiceNo: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Billing Month *</label>
              <input
                type="month"
                className="input"
                required
                value={form.month}
                onChange={(e) => setForm({ ...form, month: e.target.value })}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label>Invoice Date</label>
              <input
                type="date"
                className="input"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </div>
            {mode === 'invoice' && (
              <div className="field">
                <label>Selling To Company (Optional)</label>
                <select
                  className="select"
                  value={form.sellingToId}
                  onChange={(e) => setForm({ ...form, sellingToId: e.target.value })}
                >
                  <option value="">— Direct / Unassigned —</option>
                  {(company.sellingTo || []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="field">
            <label>Material / Description *</label>
            <input
              className="input"
              required
              placeholder="e.g., 300 GSM Duplex Board — 4 Tons"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label>Amount to be Paid *</label>
              <input
                type="number"
                min="0"
                step="any"
                required
                className="input"
                placeholder="e.g., 250000"
                value={form.amountToBePaid}
                onChange={(e) => setForm({ ...form, amountToBePaid: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Payment Amount (Paid Now)</label>
              <input
                type="number"
                min="0"
                step="any"
                className="input"
                placeholder="0"
                value={form.paymentAmount}
                onChange={(e) => setForm({ ...form, paymentAmount: e.target.value })}
              />
            </div>
          </div>

          <div className="auto-preview-box">
            <div className="auto-preview-item">
              <span>Automated Remaining</span>
              <strong style={{ color: preview.remaining > 0 ? '#d97706' : '#059669' }}>
                {formatCurrency(preview.remaining, currency)}
              </strong>
            </div>
            <div className="auto-preview-item">
              <span>Auto Status</span>
              <strong>{preview.status}</strong>
            </div>
            <div className="auto-preview-item">
              <span>Settlement %</span>
              <strong>{preview.progress}%</strong>
            </div>
          </div>

          <div className="field">
            <label>Notes</label>
            <input
              className="input"
              placeholder="Optional remarks or payment reference"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {initial ? 'Save Changes' : 'Add Entry'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function RecordPaymentModal({ entry, label, currency, onClose, onRecord }) {
  const current = computeEntryMetrics(entry);
  const [amount, setAmount] = useState(current.remaining > 0 ? String(current.remaining) : '');
  const [date, setDate] = useState(getTodayIso());
  const [mode, setMode] = useState('NEFT/RTGS');
  const [note, setNote] = useState('');

  const addAmt = Math.max(0, toNumber(amount));
  const nextMetrics = computeEntryMetrics({
    amountToBePaid: current.payable,
    paymentAmount: current.paid + addAmt,
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (addAmt <= 0) return;
    onRecord({
      amount: addAmt,
      date,
      mode,
      note: note.trim() || `${mode} payment`,
    });
  };

  return (
    <ModalFrame title={`Record Payment — ${entry.invoiceNo}`} onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className="modal-body">
          <div style={{ fontSize: 13, color: '#475569' }}>
            <strong>{label}</strong> · {entry.description}
          </div>

          <div className="auto-preview-box">
            <div className="auto-preview-item">
              <span>Amount to be Paid</span>
              <strong>{formatCurrency(current.payable, currency)}</strong>
            </div>
            <div className="auto-preview-item">
              <span>Already Paid</span>
              <strong style={{ color: '#059669' }}>{formatCurrency(current.paid, currency)}</strong>
            </div>
            <div className="auto-preview-item">
              <span>Current Remaining</span>
              <strong style={{ color: '#d97706' }}>{formatCurrency(current.remaining, currency)}</strong>
            </div>
          </div>

          <div className="field">
            <label>Payment Amount Now *</label>
            <input
              type="number"
              min="1"
              step="any"
              required
              className="input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
            />
            {current.remaining > 0 && (
              <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setAmount(String(current.remaining))}
                >
                  Full Remaining ({formatCurrency(current.remaining, currency)})
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setAmount(String(Math.round(current.remaining * 0.5)))}
                >
                  50%
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setAmount(String(Math.round(current.remaining * 0.25)))}
                >
                  25%
                </button>
              </div>
            )}
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label>Payment Date</label>
              <input
                type="date"
                className="input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Payment Mode</label>
              <select className="select" value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="NEFT/RTGS">NEFT / RTGS</option>
                <option value="UPI">UPI</option>
                <option value="Cheque">Cheque</option>
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label>Reference / Note</label>
            <input
              className="input"
              placeholder="UTR / Cheque no. / remarks"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div
            style={{
              background: '#ecfdf5',
              border: '1px solid #a7f3d0',
              borderRadius: 10,
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 13,
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#065f46', fontWeight: 600 }}>
              <CheckCircle2 size={16} /> New Automated Remaining:
            </span>
            <strong style={{ color: '#047857', fontSize: 15 }}>
              {formatCurrency(nextMetrics.remaining, currency)} ({nextMetrics.status})
            </strong>
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-emerald">
            Confirm Payment
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function SettingsModal({
  siteName,
  siteTagline,
  currency,
  onClose,
  onSaveSettings,
  onExportJson,
  onImportJson,
  onResetDemo,
}) {
  const [name, setName] = useState(siteName);
  const [tagline, setTagline] = useState(siteTagline);
  const [curr, setCurr] = useState(currency);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSaveSettings({
      siteName: name.trim() || 'MJ Trading Hub',
      siteTagline: tagline.trim() || 'Classic Papers, Viva Boards & Partner Ledger',
      currency: curr,
    });
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        onImportJson(parsed);
      } catch {
        alert('Invalid JSON backup file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <ModalFrame title="Trading Website Settings & Backup" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className="modal-body">
          <div className="field">
            <label>Trading Website Name</label>
            <input
              className="input"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., MJ Trading Hub"
            />
          </div>
          <div className="field">
            <label>Subtitle / Tagline</label>
            <input
              className="input"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Display Currency</label>
            <select className="select" value={curr} onChange={(e) => setCurr(e.target.value)}>
              <option value="INR">Indian Rupee (₹ INR)</option>
              <option value="USD">US Dollar ($ USD)</option>
            </select>
          </div>

          <div
            style={{
              borderTop: '1px solid #e2e8f0',
              paddingTop: 14,
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <button type="button" className="btn btn-sm" onClick={onExportJson}>
              <Download size={14} /> Export JSON Backup
            </button>
            <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
              <Upload size={14} /> Import JSON
              <input type="file" accept="application/json" hidden onChange={handleFileChange} />
            </label>
            <button type="button" className="btn btn-sm btn-danger-ghost" onClick={onResetDemo}>
              <RotateCcw size={14} /> Reset Default Data
            </button>
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
          <button type="submit" className="btn btn-primary">
            Save Settings
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}
