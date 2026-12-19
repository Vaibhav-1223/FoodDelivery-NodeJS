const express = require('express');
const productController = require('../controllers/productController');
const { authenticateJwt } = require('../middleware/authMiddleware');

const router = express.Router();

// GET /api/products/** is public; POST /api/products requires authentication
router.get('/', productController.getProducts);
router.post('/', authenticateJwt, productController.addProduct);

module.exports = router;
