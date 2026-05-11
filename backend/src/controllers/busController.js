const busService = require('../services/busService');

class BusController {
  async getAll(req, res) {
    try {
      const buses = await busService.getAllBuses(req.query);
      res.json({ success: true, data: buses, count: buses.length });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  async getById(req, res) {
    try {
      const bus = await busService.getBusById(req.params.id);
      res.json({ success: true, data: bus });
    } catch (err) {
      res.status(404).json({ success: false, message: err.message });
    }
  }

  async create(req, res) {
    try {
      const bus = await busService.createBus(req.body);
      res.status(201).json({ success: true, message: 'Bus created', data: bus });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async update(req, res) {
    try {
      const bus = await busService.updateBus(req.params.id, req.body);
      res.json({ success: true, message: 'Bus updated', data: bus });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async delete(req, res) {
    try {
      await busService.deleteBus(req.params.id);
      res.json({ success: true, message: 'Bus deleted' });
    } catch (err) {
      res.status(404).json({ success: false, message: err.message });
    }
  }

  async getMyBus(req, res) {
    try {
      const bus = await busService.getBusByDriver(req.user.id);
      if (!bus) return res.status(404).json({ success: false, message: 'No bus assigned to you' });
      res.json({ success: true, data: bus });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}

module.exports = new BusController();