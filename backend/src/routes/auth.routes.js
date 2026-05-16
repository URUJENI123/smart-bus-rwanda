const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const { registerValidator, loginValidator } = require('../middleware/validator');

// Express requires each route handler to be a function.
// The validators are middleware arrays; ensure they resolve properly.
router.post(
  '/register',
  authenticate,
  ...(Array.isArray(registerValidator) ? registerValidator : [registerValidator]),
  authController.register.bind(authController)
);
router.post('/login', authLimiter, ...(Array.isArray(loginValidator) ? loginValidator : [loginValidator]), authController.login.bind(authController));
router.get('/me', authenticate, authController.getProfile.bind(authController));


module.exports = router;
