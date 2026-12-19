const bcrypt = require('bcryptjs');
const { User, Role } = require('../models');

const SALT_ROUNDS = 10;

async function register({ email, password }) {
  if (!email || !password) {
    const err = new Error('Email and password are required');
    err.status = 400;
    throw err;
  }

  const existing = await User.findOne({ where: { email } });
  if (existing) {
    const err = new Error('Email is already registered');
    err.status = 409;
    throw err;
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const created = await User.create({
    email,
    password: hashedPassword,
    role: Role.ROLE_USER,
  });

  // Re-fetch through defaultScope so password is excluded from the returned object
  return User.findByPk(created.id);
}

async function authenticate(email, password) {
  if (!email || !password) {
    const err = new Error('Email and password are required');
    err.status = 400;
    throw err;
  }

  const user = await User.scope('withPassword').findOne({ where: { email } });
  if (!user) {
    const err = new Error('Invalid email or password');
    err.status = 401;
    throw err;
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    const err = new Error('Invalid email or password');
    err.status = 401;
    throw err;
  }

  return user;
}

async function getAllUsers() {
  return User.findAll();
}

module.exports = {
  register,
  authenticate,
  getAllUsers,
};
