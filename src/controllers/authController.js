const userService = require('../services/userService');
const { generateToken } = require('../utils/jwt');

async function register(req, res, next) {
  try {
    const user = await userService.register(req.body || {});
    return res.status(201).json(user);
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    const user = await userService.authenticate(email, password);
    const token = generateToken(user.email);

    // Matches Spring Boot's ResponseEntity.ok(token) plain-string response
    return res.status(200).type('text/plain').send(token);
  } catch (err) {
    return next(err);
  }
}

async function getAllUsers(req, res, next) {
  try {
    const users = await userService.getAllUsers();
    return res.status(200).json(users);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
  getAllUsers,
};
