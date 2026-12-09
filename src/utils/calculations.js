export function toNumber(val) {
  const num = Number(val);
  return Number.isFinite(num) ? num : 0;
}

export function computeEntryMetrics(entry) {
  const payable = Math.max(0, toNumber(entry.amountToBePaid));
  const paid = Math.max(0, toNumber(entry.paymentAmount));
  const remaining = Math.max(0, payable - paid);
  const advance = Math.max(0, paid - payable);
  const progress = payable > 0 ? Math.min(100, Math.round((paid / payable) * 100)) : paid > 0 ? 100 : 0;

  let status = 'Pending';
  if (payable === 0 && paid === 0) {
    status = 'Pending';
  } else if (paid > payable) {
    status = 'Advance';
  } else if (remaining === 0 && payable > 0) {
    status = 'Paid';
  } else if (paid > 0) {
    status = 'Partial';
  }

  return { payable, paid, remaining, advance, progress, status };
}

export function summarizeEntries(entries = []) {
  return entries.reduce(
    (acc, entry) => {
      const m = computeEntryMetrics(entry);
      acc.totalToBePaid += m.payable;
      acc.totalPayment += m.paid;
      acc.totalRemaining += m.remaining;
      acc.totalAdvance += m.advance;
      acc.count += 1;
      if (m.status === 'Paid' || m.status === 'Advance') acc.paidCount += 1;
      else if (m.status === 'Partial') acc.partialCount += 1;
      else acc.pendingCount += 1;
      return acc;
    },
    {
      totalToBePaid: 0,
      totalPayment: 0,
      totalRemaining: 0,
      totalAdvance: 0,
      count: 0,
      paidCount: 0,
      partialCount: 0,
      pendingCount: 0,
    }
  );
}

export function getCompletionPct(totalToBePaid, totalPayment) {
  if (totalToBePaid <= 0) return totalPayment > 0 ? 100 : 0;
  return Math.min(100, Math.round((totalPayment / totalToBePaid) * 100));
}

export function formatMonthLabel(monthKey) {
  if (!monthKey || typeof monthKey !== 'string') return 'Unknown';
  const [year, month] = monthKey.split('-');
  const monthIndex = Number(month) - 1;
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (!year || monthIndex < 0 || monthIndex > 11) return monthKey;
  return `${names[monthIndex]} ${year}`;
}

export function summarizeCompany(company) {
  const invoices = company?.invoices || [];
  const sellingTo = company?.sellingTo || [];
  const sellingEntries = sellingTo.flatMap((buyer) =>
    (buyer.entries || []).map((entry) => ({ ...entry, buyerName: buyer.name, buyerId: buyer.id }))
  );

  const invoiceStats = summarizeEntries(invoices);
  const sellingStats = summarizeEntries(sellingEntries);

  const combinedStats = {
    totalToBePaid: invoiceStats.totalToBePaid + sellingStats.totalToBePaid,
    totalPayment: invoiceStats.totalPayment + sellingStats.totalPayment,
    totalRemaining: invoiceStats.totalRemaining + sellingStats.totalRemaining,
    totalAdvance: invoiceStats.totalAdvance + sellingStats.totalAdvance,
    count: invoiceStats.count + sellingStats.count,
  };

  // Build monthly aggregation map across both Monthly Invoices & Selling To
  const monthMap = new Map();
  const ensureMonth = (monthKey) => {
    const key = monthKey || 'Unspecified';
    if (!monthMap.has(key)) {
      monthMap.set(key, {
        monthKey: key,
        label: formatMonthLabel(key),
        invoiceToBePaid: 0,
        invoicePaid: 0,
        invoiceRemaining: 0,
        sellingToBePaid: 0,
        sellingPaid: 0,
        sellingRemaining: 0,
        totalToBePaid: 0,
        totalPaid: 0,
        totalRemaining: 0,
      });
    }
    return monthMap.get(key);
  };

  for (const inv of invoices) {
    const m = computeEntryMetrics(inv);
    const bucket = ensureMonth(inv.month);
    bucket.invoiceToBePaid += m.payable;
    bucket.invoicePaid += m.paid;
    bucket.invoiceRemaining += m.remaining;
    bucket.totalToBePaid += m.payable;
    bucket.totalPaid += m.paid;
    bucket.totalRemaining += m.remaining;
  }

  for (const se of sellingEntries) {
    const m = computeEntryMetrics(se);
    const bucket = ensureMonth(se.month);
    bucket.sellingToBePaid += m.payable;
    bucket.sellingPaid += m.paid;
    bucket.sellingRemaining += m.remaining;
    bucket.totalToBePaid += m.payable;
    bucket.totalPaid += m.paid;
    bucket.totalRemaining += m.remaining;
  }

  const monthlySeries = Array.from(monthMap.values()).sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey)
  );

  return {
    invoiceStats: {
      ...invoiceStats,
      completionPct: getCompletionPct(invoiceStats.totalToBePaid, invoiceStats.totalPayment),
    },
    sellingStats: {
      ...sellingStats,
      buyerCount: sellingTo.length,
      completionPct: getCompletionPct(sellingStats.totalToBePaid, sellingStats.totalPayment),
    },
    combinedStats: {
      ...combinedStats,
      completionPct: getCompletionPct(combinedStats.totalToBePaid, combinedStats.totalPayment),
    },
    monthlySeries,
  };
}

export function summarizePortfolio(companies = []) {
  const companySummaries = companies.map((company) => ({
    company,
    ...summarizeCompany(company),
  }));

  const totals = companySummaries.reduce(
    (acc, item) => {
      acc.invoiceToBePaid += item.invoiceStats.totalToBePaid;
      acc.invoicePayment += item.invoiceStats.totalPayment;
      acc.invoiceRemaining += item.invoiceStats.totalRemaining;
      acc.sellingToBePaid += item.sellingStats.totalToBePaid;
      acc.sellingPayment += item.sellingStats.totalPayment;
      acc.sellingRemaining += item.sellingStats.totalRemaining;
      acc.combinedToBePaid += item.combinedStats.totalToBePaid;
      acc.combinedPayment += item.combinedStats.totalPayment;
      acc.combinedRemaining += item.combinedStats.totalRemaining;
      acc.invoiceCount += item.invoiceStats.count;
      acc.sellingBuyerCount += item.sellingStats.buyerCount;
      acc.sellingEntryCount += item.sellingStats.count;
      return acc;
    },
    {
      invoiceToBePaid: 0,
      invoicePayment: 0,
      invoiceRemaining: 0,
      sellingToBePaid: 0,
      sellingPayment: 0,
      sellingRemaining: 0,
      combinedToBePaid: 0,
      combinedPayment: 0,
      combinedRemaining: 0,
      invoiceCount: 0,
      sellingBuyerCount: 0,
      sellingEntryCount: 0,
    }
  );

  return {
    companySummaries,
    totals: {
      ...totals,
      invoiceCompletionPct: getCompletionPct(totals.invoiceToBePaid, totals.invoicePayment),
      sellingCompletionPct: getCompletionPct(totals.sellingToBePaid, totals.sellingPayment),
      combinedCompletionPct: getCompletionPct(totals.combinedToBePaid, totals.combinedPayment),
    },
  };
}

export function formatCurrency(amount, currency = 'INR') {
  const num = toNumber(amount);
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currency === 'INR' ? 'INR' : 'USD',
    maximumFractionDigits: 0,
  }).format(num);
}

export function makeId(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonth() {
  return getTodayIso().slice(0, 7);
}
