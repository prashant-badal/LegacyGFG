const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved = 0) {
  return { id: 1, sku: 'SKU-1', name: 'Test product', hsn: '1234', price: 10, stock, reserved };
}

test('inventory.check allows buying the last sellable unit', () => {
  assert.deepEqual(inventory.check([product(1)], [{ id: 1, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects a quantity greater than sellable stock', () => {
  assert.deepEqual(inventory.check([product(1)], [{ id: 1, qty: 2 }]), {
    ok: false,
    msg: 'Test product is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: inventory.check accepts quantity zero when stock is available', () => {
  assert.deepEqual(inventory.check([product(1)], [{ id: 1, qty: 0 }]), { ok: true });
});

test('inventory.check allows the remaining unit when stock 4 has 3 reserved', () => {
  assert.deepEqual(inventory.check([product(4, 3)], [{ id: 1, qty: 1 }]), { ok: true });
});

test('inventory.check allows exactly the remaining sellable quantity but never more', () => {
  const products = [product(4, 3)];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
});

test('inventory.reserve then order cancellation restores stock and preserves reserved units', () => {
  const item = { id: 1, sku: 'SKU-1', name: 'Test product', hsn: '1234', price: 10, qty: 1 };
  const db = {
    products: [product(5, 2)],
    orders: [],
    nextOrderId: 1
  };

  const beforeOrder = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  inventory.reserve(db.products, [item]);
  const afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  orders.add(db, {
    status: 'pending',
    items: [item],
    subtotal: 10,
    discount: 0,
    tax: 0,
    total: 10
  });
  orders.cancel(db, 1, 'Customer cancelled');
  const afterCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  assert.deepEqual({ beforeOrder, afterReserve, afterCancel }, {
    beforeOrder: { stock: 5, reserved: 2 },
    afterReserve: { stock: 4, reserved: 2 },
    afterCancel: { stock: 5, reserved: 2 }
  });
});

test('cancelling a pending order restores its stock exactly once', () => {
  const item = { id: 1, sku: 'SKU-1', name: 'Test product', hsn: '1234', price: 10, qty: 1 };
  const db = {
    products: [product(2, 0)],
    orders: [],
    nextOrderId: 1
  };

  inventory.reserve(db.products, [item]);
  const order = orders.add(db, {
    status: 'pending',
    items: [item],
    subtotal: 10,
    discount: 0,
    tax: 0,
    total: 10
  });
  assert.equal(db.products[0].stock, 1);

  assert.equal(orders.cancel(db, order.id, 'Customer cancelled').ok, true);
  assert.equal(db.products[0].stock, 2);
  assert.equal(orders.cancel(db, order.id, 'Duplicate cancellation').ok, false);
  assert.equal(db.products[0].stock, 2);
});
