const authService = require('../services/authService');

class AuthController {
  // Public registration — only creates 'user' role
  async register(req, res) {
    try {
      const { name, email, password, phone } = req.body;
      const result = await authService.register({ name, email, password, role: 'user', phone });
      res.status(201).json({ success: true, message: 'Account created', data: result });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  // Admin-only: create driver or admin accounts
  async adminCreateUser(req, res) {
    try {
      const { name, email, password, role, phone } = req.body;
      if (!['driver', 'admin', 'user'].includes(role)) {
        return res.status(400).json({ success: false, message: 'Invalid role' });
      }
      const result = await authService.register({ name, email, password, role, phone });
      // Don't return token for admin-created accounts
      res.status(201).json({ success: true, message: `${role} account created`, data: result.user });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async login(req, res) {
    try {
      const { email, password } = req.body;
      const result = await authService.login({ email, password });
      res.json({ success: true, message: 'Login successful', data: result });
    } catch (err) {
      res.status(401).json({ success: false, message: err.message });
    }
  }

  async getProfile(req, res) {
    try {
      const profile = await authService.getProfile(req.user.id);
      res.json({ success: true, data: profile });
    } catch (err) {
      res.status(404).json({ success: false, message: err.message });
    }
  }

  async changePassword(req, res) {
    try {
      const { currentPassword, newPassword } = req.body;
      if (!currentPassword || !newPassword) {
        return res.status(400).json({ success: false, message: 'currentPassword and newPassword are required' });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({ success: false, message: 'New password must be at least 6 characters' });
      }
      await authService.changePassword(req.user.id, { currentPassword, newPassword });
      res.json({ success: true, message: 'Password changed successfully' });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }
}

module.exports = new AuthController();