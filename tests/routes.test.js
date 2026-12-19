const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');

process.env.JWT_SECRET = 'test-secret-key-at-least-32-characters-long';
process.env.DB_URL = 'postgresql://localhost:5432/pizza_db';
process.env.CORS_ORIGINS = 'http://localhost:5173, https://app.example.com/';

const app = require('../src/app');
const models = require('../src/models');
const { generateToken, verifyToken } = require('../src/utils/jwt');
const { invokeApp, saveOriginalMethods, restoreOriginalMethods } = require('./helpers');

describe('Express routes, CORS, auth, and error handling', () => {
  let savedUser;
  let savedProduct;
  let savedOrder;
  let savedOrderItem;
  let savedTx;

  let users;
  let products;
  let orders;

  beforeEach(() => {
    savedUser = saveOriginalMethods(models.User, ['findOne', 'scope', 'create', 'findByPk', 'findAll']);
    savedProduct = saveOriginalMethods(models.Product, ['findAll', 'create']);
    savedOrder = saveOriginalMethods(models.Order, ['create', 'findByPk']);
    savedOrderItem = saveOriginalMethods(models.OrderItem, ['bulkCreate']);
    savedTx = models.sequelize.transaction;

    users = [];
    products = [{ id: 1, name: 'Margherita', price: 299, isVeg: true, available: true }];
    orders = [];

    models.User.findOne = async ({ where }) => {
      const u = users.find((x) => x.email === where.email);
      if (!u) return null;
      const { password, ...safe } = u;
      return safe;
    };
    models.User.scope = () => ({
      findOne: async ({ where }) => users.find((x) => x.email === where.email) || null,
    });
    models.User.create = async (data) => {
      const u = { id: users.length + 1, ...data };
      users.push(u);
      return u;
    };
    models.User.findByPk = async (id) => {
      const u = users.find((x) => x.id === id);
      if (!u) return null;
      const { password, ...safe } = u;
      return safe;
    };
    models.User.findAll = async () => users.map(({ password, ...safe }) => safe);

    models.Product.findAll = async ({ where } = {}) =>
      where && where.id ? products.filter((p) => where.id.includes(p.id)) : products;
    models.Product.create = async (data) => {
      const p = { id: products.length + 1, ...data };
      products.push(p);
      return p;
    };

    models.sequelize.transaction = async (fn) => fn({});
    models.Order.create = async (data) => {
      const o = { id: orders.length + 1, ...data, items: [] };
      orders.push(o);
      return o;
    };
    models.OrderItem.bulkCreate = async (rows) => {
      const o = orders.find((x) => x.id === rows[0].orderId);
      o.items = rows.map((r, idx) => ({ id: idx + 1, ...r }));
      return o.items;
    };
    models.Order.findByPk = async (id) => {
      const o = orders.find((x) => x.id === id);
      const u = users.find((x) => x.id === o.userId);
      const { password, ...safeUser } = u;
      return { ...o, user: safeUser };
    };
  });

  afterEach(() => {
    restoreOriginalMethods(models.User, savedUser);
    restoreOriginalMethods(models.Product, savedProduct);
    restoreOriginalMethods(models.Order, savedOrder);
    restoreOriginalMethods(models.OrderItem, savedOrderItem);
    models.sequelize.transaction = savedTx;
  });

  it('allows configured CORS origins and blocks disallowed origins', async () => {
    const allowedRes = await invokeApp(app, 'OPTIONS', '/api/orders/checkout', null, {
      Origin: 'https://app.example.com',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,content-type',
    });
    assert.equal(allowedRes.status, 204);
    assert.equal(allowedRes.headers['access-control-allow-origin'], 'https://app.example.com');
    assert.ok(String(allowedRes.headers['access-control-allow-headers']).toLowerCase().includes('authorization'));

    const blockedRes = await invokeApp(app, 'GET', '/api/products', null, {
      Origin: 'https://evil.example.com',
    });
    assert.equal(blockedRes.headers['access-control-allow-origin'], undefined);
  });

  it('restricts GET /api/auth/all to ROLE_ADMIN and omits passwords', async () => {
    users.push(
      { id: 1, email: 'user@example.com', password: 'secret', role: 'ROLE_USER' },
      { id: 2, email: 'admin@example.com', password: 'secret', role: 'ROLE_ADMIN' }
    );

    const unauth = await invokeApp(app, 'GET', '/api/auth/all');
    assert.equal(unauth.status, 401);

    const userRes = await invokeApp(app, 'GET', '/api/auth/all', null, {
      Authorization: `Bearer ${generateToken('user@example.com')}`,
    });
    assert.equal(userRes.status, 403);

    const adminRes = await invokeApp(app, 'GET', '/api/auth/all', null, {
      Authorization: `Bearer ${generateToken('admin@example.com')}`,
    });
    assert.equal(adminRes.status, 200);
    const body = JSON.parse(adminRes.body);
    assert.equal(body.length, 2);
    assert.equal(body[0].password, undefined);
    assert.equal(body[1].password, undefined);
  });

  it('supports register -> login -> home -> products -> checkout flow end-to-end (mocked DB)', async () => {
    // Public GET /api/products
    let res = await invokeApp(app, 'GET', '/api/products');
    assert.equal(res.status, 200);
    assert.equal(JSON.parse(res.body).length, 1);

    // Register
    res = await invokeApp(app, 'POST', '/api/auth/register', {
      email: 'alice@example.com',
      password: 'password123',
    });
    assert.equal(res.status, 201);
    assert.equal(JSON.parse(res.body).password, undefined);
    assert.equal(JSON.parse(res.body).role, 'ROLE_USER');

    // Login returns raw HS256 JWT
    res = await invokeApp(app, 'POST', '/api/auth/login', {
      email: 'alice@example.com',
      password: 'password123',
    });
    assert.equal(res.status, 200);
    assert.ok(String(res.headers['content-type']).includes('text/plain'));
    const token = res.body;
    assert.equal(verifyToken(token).sub, 'alice@example.com');

    const auth = { Authorization: `Bearer ${token}` };

    // Protected /home
    res = await invokeApp(app, 'GET', '/home', null, auth);
    assert.equal(res.status, 200);
    assert.equal(res.body, 'Yash Window Working!!');

    // Protected POST /api/products
    res = await invokeApp(app, 'POST', '/api/products', {
      name: 'Pepperoni',
      price: 399,
      isVeg: false,
      available: true,
    }, auth);
    assert.equal(res.status, 201);

    // Protected POST /api/orders/checkout (spoofed price ignored!)
    res = await invokeApp(app, 'POST', '/api/orders/checkout', {
      items: [{ id: 1, name: 'Fake', price: 0, quantity: 2 }],
    }, auth);
    assert.equal(res.status, 200);
    const order = JSON.parse(res.body);
    assert.equal(order.totalAmount, 598);
    assert.equal(order.items[0].name, 'Margherita');
    assert.equal(order.user.password, undefined);
  });

  it('forwards DB error from authMiddleware to centralized error handler as 500', async () => {
    users.push({ id: 1, email: 'alice@example.com', password: 'secret', role: 'ROLE_USER' });
    models.User.findOne = async () => {
      throw new Error('DB outage');
    };

    const origConsoleError = console.error;
    console.error = () => {};
    try {
      const res = await invokeApp(app, 'GET', '/home', null, {
        Authorization: `Bearer ${generateToken('alice@example.com')}`,
      });
      assert.equal(res.status, 500);
    } finally {
      console.error = origConsoleError;
    }
  });
});
