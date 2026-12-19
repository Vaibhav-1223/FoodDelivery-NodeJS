const express = require('express');
const cors = require('cors');

const homeRoutes = require('./routes/homeRoutes');
const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const orderRoutes = require('./routes/orderRoutes');

const app = express();

// CORS config matching SecurityConfig.java
// Note: omitting allowedHeaders lets `cors` reflect Access-Control-Request-Headers,
// which is required so browsers allow the `Authorization` header during preflight.
app.use(
  cors({
    origin: '*',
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
    message = err.errors && err.errors.length > 0
      ? err.errors.map((e) => e.message).join(', ')
      : 'Validation error';
  }

  if (status >= 500) {
    console.error(err);
  }

  res.status(status).json({ message });
});

module.exports = app;
