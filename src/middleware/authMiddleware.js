const { User } = require('../models');
const { verifyToken } = require('../utils/jwt');

async function authenticateJwt(req, res, next) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Missing or invalid Authorization header' });
  }

  const token = header.slice(7).trim();
  if (!token) {
    return res.status(401).json({ message: 'Missing or invalid Authorization header' });
  }

  // Step 1: Verify JWT only (authentication errors -> 401)
  let payload;
  try {
    payload = verifyToken(token);
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }

  const email = payload && payload.sub;
  if (!email) {
    return res.status(401).json({ message: 'Invalid token subject' });
  }

  // Step 2: Look up user in database (DB errors -> centralized error handler)
  try {
    const user = await User.findOne({ where: { email } });
    if (!user) {
      return res.status(401).json({ message: 'User not found for token' });
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Forbidden: insufficient permissions' });
    }

    return next();
  };
}

module.exports = {
  authenticateJwt,
  requireRole,
};
