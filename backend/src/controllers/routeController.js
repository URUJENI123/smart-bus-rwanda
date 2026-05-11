const routeService = require('../services/routeService');

class RouteController {
  async getAll(req, res) {
    try {
      const activeOnly = req.query.active === 'true';
      const routes = await routeService.getAllRoutes(activeOnly);
      res.json({ success: true, data: routes, count: routes.length });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  async getById(req, res) {
    try {
      const route = await routeService.getRouteById(req.params.id);
      res.json({ success: true, data: route });
    } catch (err) {
      res.status(404).json({ success: false, message: err.message });
    }
  }

  async create(req, res) {
    try {
      const route = await routeService.createRoute(req.body);
      res.status(201).json({ success: true, message: 'Route created', data: route });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async update(req, res) {
    try {
      const route = await routeService.updateRoute(req.params.id, req.body);
      res.json({ success: true, message: 'Route updated', data: route });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async delete(req, res) {
    try {
      await routeService.deleteRoute(req.params.id);
      res.json({ success: true, message: 'Route deleted' });
    } catch (err) {
      res.status(404).json({ success: false, message: err.message });
    }
  }

  async getBusesByRoute(req, res) {
    try {
      const buses = await routeService.getBusesByRoute(req.params.id);
      res.json({ success: true, data: buses, count: buses.length });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}

module.exports = new RouteController();