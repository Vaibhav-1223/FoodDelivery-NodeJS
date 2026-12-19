const express = require('express');
const authController = require('../controllers/authController');

const router = express.Router();

// Public routes (matches /api/auth/** permitAll in SecurityConfig)
router.post('/register', authController.register);
router.post('/login', authController.login);
router.get('/all', authController.getAllUsers);

module.exports = router;
