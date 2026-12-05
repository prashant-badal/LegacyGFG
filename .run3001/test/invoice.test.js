const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const orders = [
  { id: 1001, coupon: '', items: [
    { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 2 },
    { id: 2, sku: 'GRN-002', name: 'Unpolished Toor Dal 1kg', hsn: '0713', price: 165, qty: 2 }
  ] },
  { id: 1002, coupon: 'SAVE10', items: [
    { id: 1, sku: 'GRN-001', name: 'Indrayani Basmati Rice 5kg', hsn: '1006', price: 640, qty: 1 },
    { id: 4, sku: 'OIL-001', name: 'Cold-Pressed Sunflower Oil 1L', hsn: '1512', price: 190, qty: 2 }
  ] },
  { id: 1004, coupon: 'SAVE10', items: [
    { id: 5, sku: 'OIL-002', name: 'Cold-Pressed Groundnut Oil 5L', hsn: '1508', price: 1120, qty: 2 }
  ] },
  { id: 1008, coupon: '', items: [
    { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 1 },
    { id: 12, sku: 'BEV-003', name: 'Kokum Sherbet Concentrate 750ml', hsn: '2106', price: 180, qty: 2 }
  ] }
];

orders.forEach((order) => order.items.forEach((item) => { item.gstRate = undefined; }));

const expected = {
  1001: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9 },
  1002: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
  1004: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
  1008: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 }
};

for (const order of orders) {
  test(`Invoice figures for #${order.id}`, () => {
    const actual = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);
    assert.deepEqual(
      { subtotal: actual.subtotal, discount: actual.discount, tax: actual.tax, cgst: actual.cgst, sgst: actual.sgst, total: actual.total },
      expected[order.id]
    );
    assert.deepEqual(
      { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
      { subtotal: expected[order.id].subtotal, discount: expected[order.id].discount, tax: expected[order.id].tax, total: expected[order.id].total }
    );
  });
}

test('Invoice matches checkout totals and per-line GST breakdown', () => {
  for (const order of orders) {
    const actual = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);
    assert.deepEqual(
      { subtotal: actual.subtotal, discount: actual.discount, tax: actual.tax, cgst: actual.cgst, sgst: actual.sgst, total: actual.total },
      { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, cgst: checkout.cgst, sgst: checkout.sgst, total: checkout.total },
      `order #${order.id}`
    );
    assert.deepEqual(
      actual.rows.map((row) => ({ hsn: row.hsn, gstPercent: row.gstPercent, lineTax: row.lineTax })),
      checkout.lines.map((line) => ({ hsn: line.hsn, gstPercent: line.gstPercent, lineTax: line.tax })),
      `order #${order.id} line breakdown`
    );
  }
});
