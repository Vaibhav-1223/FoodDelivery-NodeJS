const express = require('express');
const orderController = require('../controllers/orderController');
const { authenticateJwt } = require('../middleware/authMiddleware');

const router = express.Router();

// All order routes require authentication
router.use(authenticateJwt);
router.post('/checkout', orderController.checkout);

module.exports = router;
