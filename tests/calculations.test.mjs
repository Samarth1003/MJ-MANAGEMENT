import assert from 'node:assert/strict';
import {
  computeEntryMetrics,
  summarizeCompany,
  summarizePortfolio,
} from '../src/utils/calculations.js';
import { createDefaultData } from '../src/data/initialData.js';

// 1. Entry metrics automation tests
{
  const paid = computeEntryMetrics({ amountToBePaid: 100000, paymentAmount: 100000 });
  assert.equal(paid.remaining, 0);
  assert.equal(paid.status, 'Paid');
  assert.equal(paid.progress, 100);

  const partial = computeEntryMetrics({ amountToBePaid: 200000, paymentAmount: 50000 });
  assert.equal(partial.remaining, 150000);
  assert.equal(partial.status, 'Partial');
  assert.equal(partial.progress, 25);

  const pending = computeEntryMetrics({ amountToBePaid: 80000, paymentAmount: 0 });
  assert.equal(pending.remaining, 80000);
  assert.equal(pending.status, 'Pending');

  const advance = computeEntryMetrics({ amountToBePaid: 50000, paymentAmount: 60000 });
  assert.equal(advance.remaining, 0);
  assert.equal(advance.advance, 10000);
  assert.equal(advance.status, 'Advance');
}

// 2. Default data verification: Classic Papers & Viva Boards
{
  const data = createDefaultData();
  assert.equal(data.companies.length, 2);
  assert.equal(data.companies[0].name, 'Classic Papers');
  assert.equal(data.companies[1].name, 'Viva Boards');

  for (const company of data.companies) {
    const summary = summarizeCompany(company);
    assert.ok(summary.invoiceStats.totalToBePaid > 0);
    assert.ok(summary.invoiceStats.totalPayment > 0);
    assert.equal(
      summary.invoiceStats.totalRemaining,
      summary.invoiceStats.totalToBePaid - summary.invoiceStats.totalPayment
    );
    assert.ok(summary.sellingStats.buyerCount >= 2);
    assert.ok(summary.monthlySeries.length >= 3);
  }

  const portfolio = summarizePortfolio(data.companies);
  assert.equal(
    portfolio.totals.combinedRemaining,
    portfolio.totals.invoiceRemaining + portfolio.totals.sellingRemaining
  );
}

console.log('All MJ Trading Hub calculation & automation tests passed!');
