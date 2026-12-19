const express = require('express');
const authController = require('../controllers/authController');
const { authenticateJwt, requireRole } = require('../middleware/authMiddleware');
const { Role } = require('../models');

const router = express.Router();

// Public authentication endpoints
router.post('/register', authController.register);
router.post('/login', authController.login);

// Restricted to administrators (hardened vs Spring Boot's public testing endpoint)
router.get('/all', authenticateJwt, requireRole(Role.ROLE_ADMIN), authController.getAllUsers);

module.exports = router;
