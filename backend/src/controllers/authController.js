const authService = require('../services/authService');

class AuthController {
  async register(req, res) {
    try {
      const { name, email, password, role, phone } = req.body;
      if (!name || !email || !password) {
        return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
      }
      // Only admins can create driver/admin accounts
      if ((role === 'driver' || role === 'admin') && (!req.user || req.user.role !== 'admin')) {
        return res.status(403).json({ success: false, message: 'Only admins can create driver or admin accounts' });
      }
      const result = await authService.register({ name, email, password, role, phone });
      res.status(201).json({ success: true, message: 'Account created successfully', data: result });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async login(req, res) {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ success: false, message: 'Email and password required' });
      }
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
}

module.exports = new AuthController();