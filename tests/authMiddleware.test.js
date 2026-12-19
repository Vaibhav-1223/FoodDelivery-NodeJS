const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-secret-key-at-least-32-characters-long';
process.env.DB_URL = 'postgresql://localhost:5432/pizza_db';

const { User, Role } = require('../src/models');
const { authenticateJwt, requireRole } = require('../src/middleware/authMiddleware');
const { generateToken } = require('../src/utils/jwt');
const { saveOriginalMethods, restoreOriginalMethods } = require('./helpers');

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('authMiddleware', () => {
  let savedUser;

  beforeEach(() => {
    savedUser = saveOriginalMethods(User, ['findOne']);
  });

  afterEach(() => {
    restoreOriginalMethods(User, savedUser);
  });

  it('returns 401 when Authorization header is missing or empty', async () => {
    for (const headers of [{}, { authorization: 'Basic abc' }, { authorization: 'Bearer   ' }]) {
      const res = createMockRes();
      let nextCalled = false;
      await authenticateJwt({ headers }, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, false);
      assert.equal(res.statusCode, 401);
    }
  });

  it('returns 401 for invalid or expired tokens without calling DB', async () => {
    let dbCalled = false;
    User.findOne = async () => {
      dbCalled = true;
      return null;
    };

    const expired = jwt.sign({}, process.env.JWT_SECRET, {
      algorithm: 'HS256',
      subject: 'alice@example.com',
      expiresIn: -60,
    });

    for (const token of ['not.a.jwt', expired]) {
      const res = createMockRes();
      let nextCalled = false;
      await authenticateJwt({ headers: { authorization: `Bearer ${token}` } }, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, false);
      assert.equal(res.statusCode, 401);
    }

    assert.equal(dbCalled, false);
  });

  it('forwards database errors to next(err) instead of returning 401', async () => {
    const dbError = new Error('Connection terminated unexpectedly');
    dbError.name = 'SequelizeConnectionError';
    User.findOne = async () => {
      throw dbError;
    };

    const token = generateToken('alice@example.com');
    const res = createMockRes();
    let forwardedError = null;

    await authenticateJwt({ headers: { authorization: `Bearer ${token}` } }, res, (err) => {
      forwardedError = err;
    });

    assert.equal(forwardedError, dbError);
    assert.equal(res.body, null);
  });

  it('returns 401 when token is valid but user no longer exists', async () => {
    User.findOne = async () => null;
    const token = generateToken('ghost@example.com');
    const res = createMockRes();
    let nextCalled = false;

    await authenticateJwt({ headers: { authorization: `Bearer ${token}` } }, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
  });

  it('attaches user and calls next() for valid token and existing user', async () => {
    const mockUser = { id: 1, email: 'alice@example.com', role: Role.ROLE_USER };
    User.findOne = async () => mockUser;
    const token = generateToken('alice@example.com');
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = createMockRes();
    let nextErr;
    let nextCalled = false;

    await authenticateJwt(req, res, (err) => {
      nextCalled = true;
      nextErr = err;
    });

    assert.equal(nextCalled, true);
    assert.equal(nextErr, undefined);
    assert.deepEqual(req.user, mockUser);
  });

  it('requireRole allows authorized roles and returns 403 for others', () => {
    const adminOnly = requireRole(Role.ROLE_ADMIN);

    const resUnauth = createMockRes();
    adminOnly({}, resUnauth, () => assert.fail('Should not call next'));
    assert.equal(resUnauth.statusCode, 401);

    const resUser = createMockRes();
    adminOnly({ user: { role: Role.ROLE_USER } }, resUser, () => assert.fail('Should not call next'));
    assert.equal(resUser.statusCode, 403);

    const resAdmin = createMockRes();
    let allowed = false;
    adminOnly({ user: { role: Role.ROLE_ADMIN } }, resAdmin, () => {
      allowed = true;
    });
    assert.equal(allowed, true);
  });
});
