const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');

process.env.JWT_SECRET = 'test-secret-key-at-least-32-characters-long';
process.env.DB_URL = 'postgresql://localhost:5432/pizza_db';

const models = require('../src/models');
const orderService = require('../src/services/orderService');
const { saveOriginalMethods, restoreOriginalMethods } = require('./helpers');

describe('orderService.placeOrder', () => {
  let savedUser;
  let savedProduct;
  let savedOrder;
  let savedOrderItem;
  let savedTx;

  let transactionCalls;
  let createdOrder;
  let createdItems;
  let dbProducts;

  beforeEach(() => {
    savedUser = saveOriginalMethods(models.User, ['findOne']);
    savedProduct = saveOriginalMethods(models.Product, ['findAll']);
    savedOrder = saveOriginalMethods(models.Order, ['create', 'findByPk']);
    savedOrderItem = saveOriginalMethods(models.OrderItem, ['bulkCreate']);
    savedTx = models.sequelize.transaction;

    transactionCalls = 0;
    createdOrder = null;
    createdItems = null;
    dbProducts = [
      { id: 1, name: 'Margherita', price: 299, available: true },
      { id: 2, name: 'Farmhouse', price: 399.5, available: true },
      { id: 3, name: 'Sold Out Pizza', price: 499, available: false },
    ];

    models.User.findOne = async ({ where }) =>
      where.email === 'alice@example.com'
        ? { id: 10, email: 'alice@example.com', role: 'ROLE_USER' }
        : null;

    models.Product.findAll = async ({ where }) =>
      dbProducts.filter((p) => where.id.includes(p.id));

    models.sequelize.transaction = async (fn) => {
      transactionCalls += 1;
      const fakeTx = { id: `tx-${transactionCalls}` };
      return fn(fakeTx);
    };

    models.Order.create = async (data, opts) => {
      assert.ok(opts && opts.transaction, 'Order.create must run inside transaction');
      createdOrder = { id: 100, ...data };
      return createdOrder;
    };

    models.OrderItem.bulkCreate = async (rows, opts) => {
      assert.ok(opts && opts.transaction, 'OrderItem.bulkCreate must run inside transaction');
      createdItems = rows;
      return rows.map((row, idx) => ({ id: idx + 1, ...row }));
    };

    models.Order.findByPk = async (id, opts) => {
      assert.ok(opts && opts.transaction, 'Order.findByPk must run inside transaction');
      return {
        ...createdOrder,
        id,
        user: { id: 10, email: 'alice@example.com', role: 'ROLE_USER' },
        items: createdItems,
      };
    };
  });

  afterEach(() => {
    restoreOriginalMethods(models.User, savedUser);
    restoreOriginalMethods(models.Product, savedProduct);
    restoreOriginalMethods(models.Order, savedOrder);
    restoreOriginalMethods(models.OrderItem, savedOrderItem);
    models.sequelize.transaction = savedTx;
  });

  it('ignores frontend-supplied price and name and calculates total from database prices', async () => {
    const order = await orderService.placeOrder('alice@example.com', {
      items: [
        { id: 1, name: 'Hacked Free Pizza', price: 0.01, quantity: 2 },
        { id: 2, name: 'Tampered Name', price: 1, quantity: 1 },
      ],
    });

    assert.equal(transactionCalls, 1);
    assert.equal(order.totalAmount, 997.5);
    assert.equal(order.items.length, 2);
    assert.equal(order.items[0].name, 'Margherita');
    assert.equal(order.items[0].price, 299);
    assert.equal(order.items[1].name, 'Farmhouse');
    assert.equal(order.items[1].price, 399.5);
  });

  it('handles duplicate product IDs in the same cart', async () => {
    const order = await orderService.placeOrder('alice@example.com', {
      items: [
        { id: 1, quantity: 1 },
        { id: 1, quantity: 3 },
      ],
    });

    assert.equal(order.totalAmount, 1196);
    assert.equal(order.items.length, 2);
  });

  it('rejects missing product with 404 without creating an order', async () => {
    await assert.rejects(
      () => orderService.placeOrder('alice@example.com', { items: [{ id: 999, quantity: 1 }] }),
      (err) => err.status === 404 && err.message.includes('999')
    );
    assert.equal(createdOrder, null);
    assert.equal(createdItems, null);
  });

  it('rejects unavailable product with 400 without creating an order', async () => {
    await assert.rejects(
      () => orderService.placeOrder('alice@example.com', { items: [{ id: 3, quantity: 1 }] }),
      (err) => err.status === 400 && err.message.includes('unavailable')
    );
    assert.equal(createdOrder, null);
  });

  it('rejects product with invalid/missing price in DB with 400', async () => {
    dbProducts.push({ id: 4, name: 'Unpriced Pizza', price: null, available: true });
    await assert.rejects(
      () => orderService.placeOrder('alice@example.com', { items: [{ id: 4, quantity: 1 }] }),
      (err) => err.status === 400 && err.message.includes('invalid price')
    );
    assert.equal(createdOrder, null);
  });

  it('rejects empty cart, invalid IDs, and invalid quantities with 400', async () => {
    for (const payload of [
      { items: [] },
      { items: [null] },
      { items: [{ id: 'abc', quantity: 1 }] },
      { items: [{ id: 0, quantity: 1 }] },
      { items: [{ id: 1, quantity: 0 }] },
      { items: [{ id: 1, quantity: -2 }] },
      { items: [{ id: 1, quantity: 1.5 }] },
    ]) {
      await assert.rejects(
        () => orderService.placeOrder('alice@example.com', payload),
        (err) => err.status === 400
      );
    }
    assert.equal(transactionCalls, 0);
  });

  it('rejects unknown user with 404', async () => {
    await assert.rejects(
      () => orderService.placeOrder('missing@example.com', { items: [{ id: 1, quantity: 1 }] }),
      (err) => err.status === 404
    );
    assert.equal(transactionCalls, 0);
  });
});
