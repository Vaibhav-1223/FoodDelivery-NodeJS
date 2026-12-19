const express = require('express');
const homeController = require('../controllers/homeController');
const { authenticateJwt } = require('../middleware/authMiddleware');

const router = express.Router();

// Protected (matches .anyRequest().authenticated() in SecurityConfig)
router.get('/', authenticateJwt, homeController.home);

module.exports = router;
