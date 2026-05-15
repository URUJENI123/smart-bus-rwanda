const adminService = require('../services/adminService');

class AdminController {
  async getDashboard(req, res) {
    try {
      const stats = await adminService.getDashboardStats();
      res.json({ success: true, data: stats });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  async getAllUsers(req, res) {
    try {
      const { role, is_active, page, limit } = req.query;

      // Accept both boolean-like strings and numbers
      const isActiveParsed = is_active === undefined ? undefined : (is_active === 'true' || is_active === true || is_active === 1);

      const result = await adminService.getAllUsers({
        role,
        is_active: isActiveParsed,
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
      });

      res.json({ success: true, data: result });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async updateUser(req, res) {
    try {
      const { id } = req.params;
      const updates = {
        name: req.body.name,
        phone: req.body.phone,
        role: req.body.role,
        // allow explicit is_active updates
        is_active: req.body.is_active,
        password: req.body.password,
      };

      const result = await adminService.updateUser(id, updates);
      res.json({ success: true, message: 'User updated', data: result });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async deactivateUser(req, res) {
    try {
      const { id } = req.params;
      const result = await adminService.deactivateUser(id);
      res.json({ success: true, message: 'User deactivated', data: result });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async getAllTrips(req, res) {
    try {
      const { status, bus_id, driver_id, page, limit } = req.query;

      const result = await adminService.getAllTrips({
        status,
        bus_id,
        driver_id,
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
      });

      res.json({ success: true, data: result });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async getLiveSnapshot(req, res) {
    try {
      const snapshot = await adminService.getLiveBusSnapshot();
      res.json({ success: true, data: snapshot });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}

module.exports = new AdminController();

