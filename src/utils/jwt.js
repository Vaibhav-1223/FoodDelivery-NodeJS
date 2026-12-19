const jwt = require('jsonwebtoken');

const EXPIRATION_TIME = '24h';

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not set');
  }
  return secret;
}

function generateToken(email) {
  return jwt.sign({}, getSecret(), {
    algorithm: 'HS256',
    subject: email,
    expiresIn: EXPIRATION_TIME,
  });
}

function verifyToken(token) {
  return jwt.verify(token, getSecret(), { algorithms: ['HS256'] });
}

module.exports = {
  generateToken,
  verifyToken,
};
