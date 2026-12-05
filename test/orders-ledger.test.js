const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const mixedDateDb = {
  orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ]
};

test('orders.list default order sorts DD/MM/YYYY dates newest first', () => {
  assert.deepEqual(orders.list(mixedDateDb).map((order) => order.id), [1, 2, 3]);
});

test('orders.list from date picker input filters by real date', () => {
  assert.deepEqual(orders.list(mixedDateDb, { from: '2022-02-01' }).map((order) => order.id), [1]);
});

test('orders.list to date picker input filters by real date', () => {
  assert.deepEqual(orders.list(mixedDateDb, { to: '2022-02-28' }).map((order) => order.id), [2, 3]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey only swaps ISO components and preserves other strings', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.normalizeDateKey('2022-3-5'), '5/3/2022');
});

function settlementDb() {
  return {
    customers: [{ id: 7, name: 'Meera', openingBalance: 0, totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('numeric settlement 500 updates Meera balance to 732.01', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, 500, 'cash');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('string settlement "500" is added numerically', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, '500', 'cash');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without changing totals', () => {
  for (const amount of [0, -500]) {
    const db = settlementDb();
    const result = ledger.recordSettlement(db, 7, amount, 'cash');
    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.settlements.length, 0);
    assert.equal(db.nextSettlementId, 501);
  }
});

test('non-numeric settlement is rejected without changing totals', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number', 'cash');
  assert.equal(result.ok, false);
  assert.equal(result.customer, undefined);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('orders and settlements use real dates and numeric amounts', () => {
  assert.deepEqual(orders.list(mixedDateDb).map((order) => order.id), [1, 2, 3]);
  assert.deepEqual(orders.list(mixedDateDb, { from: '2022-02-01' }).map((order) => order.id), [1]);
  assert.deepEqual(orders.list(mixedDateDb, { to: '2022-02-28' }).map((order) => order.id), [2, 3]);

  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, '500', 'cash');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  for (const amount of [0, -500, 'not-a-number']) {
    const invalidDb = settlementDb();
    const invalidResult = ledger.recordSettlement(invalidDb, 7, amount, 'cash');
    assert.equal(invalidResult.ok, false);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
    assert.equal(invalidDb.settlements.length, 0);
  }
});
