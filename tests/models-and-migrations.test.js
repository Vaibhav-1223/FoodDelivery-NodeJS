const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const bcrypt = require('bcryptjs');

process.env.JWT_SECRET = 'test-secret-key-at-least-32-characters-long';
process.env.DB_URL = 'jdbc:postgresql://db.example.com:5433/pizza_db?sslmode=require';
process.env.DB_USERNAME = 'demo_user';
process.env.DB_PASSWORD = 'demo_password';

const models = require('../src/models');
const { runMigrations } = require('../src/config/migrator');
const { generateToken, verifyToken } = require('../src/utils/jwt');

describe('Models, database config, JWT, and safe migrations', () => {
  it('parses JDBC URL and auto-enables SSL when sslmode=require', () => {
    assert.equal(models.sequelize.config.host, 'db.example.com');
    assert.equal(models.sequelize.config.port, 5433);
    assert.equal(models.sequelize.config.database, 'pizza_db');
    assert.equal(models.sequelize.options.dialectOptions.ssl.require, true);
  });

  it('preserves exact Hibernate table names, column mappings, associations, and numeric BIGINT getters', () => {
    assert.equal(models.User.getTableName(), 'users');
    assert.equal(models.Product.getTableName(), 'product');
    assert.equal(models.Order.getTableName(), 'orders');
    assert.equal(models.OrderItem.getTableName(), 'order_item');

    assert.equal(models.Product.rawAttributes.imageUrl.field, 'image_url');
    assert.equal(models.Product.rawAttributes.isVeg.field, 'is_veg');
    assert.equal(models.Order.rawAttributes.totalAmount.field, 'total_amount');
    assert.equal(models.Order.rawAttributes.createdAt.field, 'created_at');
    assert.equal(models.Order.rawAttributes.userId.field, 'user_id');
    assert.equal(models.OrderItem.rawAttributes.productId.field, 'product_id');
    assert.equal(models.OrderItem.rawAttributes.orderId.field, 'order_id');

    assert.ok(models.Order.associations.user);
    assert.ok(models.Order.associations.items);
    assert.ok(models.OrderItem.associations.order);

    const user = models.User.build({ id: '42', email: 'u@test.com', password: 'x', role: 'ROLE_USER' });
    const item = models.OrderItem.build({ id: '9', productId: '7', orderId: '3', price: 100, quantity: 1 });
    assert.equal(user.id, 42);
    assert.equal(item.productId, 7);
    assert.equal(item.orderId, 3);
  });

  it('generates HS256 JWT with 24h expiry and Spring-compatible $2a$ bcrypt hashes', () => {
    const token = generateToken('bob@example.com');
    const decoded = verifyToken(token);
    const header = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString('utf8'));
    assert.equal(header.alg, 'HS256');
    assert.equal(decoded.sub, 'bob@example.com');
    assert.equal(decoded.exp - decoded.iat, 86400);

    const hash = bcrypt.hashSync('secret123', 10);
    assert.ok(hash.startsWith('$2a$10$'));
    assert.equal(bcrypt.compareSync('secret123', hash), true);
  });

  it('runs idempotent IF NOT EXISTS migrations once and skips already-applied ones', async () => {
    const queries = [];
    const applied = new Set();

    const fakeSequelize = {
      async query(sql, options = {}) {
        queries.push(sql);
        if (sql.includes('SELECT id FROM schema_migrations')) {
          return [[...applied].map((id) => ({ id }))];
        }
        if (sql.includes('INSERT INTO schema_migrations')) {
          applied.add(options.replacements.id);
        }
        return [[]];
      },
      async transaction(fn) {
        return fn({ fake: true });
      },
    };

    const firstRun = await runMigrations(fakeSequelize);
    assert.deepEqual(firstRun, ['001-initial-schema']);
    assert.ok(queries.some((q) => q.includes('CREATE TABLE IF NOT EXISTS users')));
    assert.ok(queries.some((q) => q.includes('CREATE TABLE IF NOT EXISTS product')));
    assert.ok(queries.some((q) => q.includes('CREATE TABLE IF NOT EXISTS orders')));
    assert.ok(queries.some((q) => q.includes('CREATE TABLE IF NOT EXISTS order_item')));
    assert.ok(!queries.some((q) => /\bDROP TABLE\b|\bALTER TABLE\b/i.test(q)));

    const secondRun = await runMigrations(fakeSequelize);
    assert.deepEqual(secondRun, []);
  });

  it('does not use sequelize.sync({ alter: true }) in src/server.js', () => {
    const serverSource = fs.readFileSync(path.join(__dirname, '..', 'src', 'server.js'), 'utf8');
    assert.ok(!serverSource.includes('sync('));
    assert.ok(!serverSource.includes('alter: true'));
  });
});
