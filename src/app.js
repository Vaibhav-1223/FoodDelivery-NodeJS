const express = require('express');
const cors = require('cors');

const homeRoutes = require('./routes/homeRoutes');
const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const orderRoutes = require('./routes/orderRoutes');

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:5173',
];

function getAllowedOrigins() {
  const raw = process.env.CORS_ORIGINS;
  if (!raw || !raw.trim()) {
    return DEFAULT_ALLOWED_ORIGINS;
  }

  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

const app = express();

// Configurable CORS (replaces wildcard `*`).
// Omitting `allowedHeaders` lets `cors` reflect Access-Control-Request-Headers
// so browsers allow `Authorization` and `Content-Type` on preflight requests.
app.use(
  cors({
    origin(requestOrigin, callback) {
      // Allow non-browser requests with no Origin header (e.g., curl, Postman, server-to-server)
      if (!requestOrigin) {
        return callback(null, true);
      }

      const normalizedOrigin = requestOrigin.replace(/\/+$/, '');
      const allowedOrigins = getAllowedOrigins();

      if (allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }

      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    credentials: false,
  })
);

app.use(express.json());

// Routes
app.use('/home', homeRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Global error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  let status = err.status || 500;
  let message = err.message || 'Internal Server Error';

  if (err.name === 'SequelizeUniqueConstraintError') {
    status = 409;
    message = 'Resource already exists';
  } else if (err.name === 'SequelizeValidationError') {
    status = 400;
    message =
      err.errors && err.errors.length > 0
        ? err.errors.map((e) => e.message).join(', ')
        : 'Validation error';
  } else if (status >= 500 && process.env.NODE_ENV === 'production') {
    message = 'Internal Server Error';
  }

  if (status >= 500) {
    console.error(err);
  }

  res.status(status).json({ message });
});

app.getAllowedOrigins = getAllowedOrigins;

module.exports = app;
