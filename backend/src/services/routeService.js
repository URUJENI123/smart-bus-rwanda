const routeRepository = require('../repositories/route.repository');

class RouteService {
  async getAllRoutes(activeOnly = false) {
    return await routeRepository.getAllRoutes(activeOnly);
  }

  async getRouteById(id) {
    const route = await routeRepository.getRouteById(id);
    if (!route) throw new Error('Route not found');
    return route;
  }

  async createRoute({ name, description, origin, destination, stops = [], fare = 0 }) {
    return await routeRepository.createRoute({ name, description, origin, destination, stops, fare });
  }

  async updateRoute(id, updates) {
    const fields = [];
    const values = [];
    let idx = 1;
    const allowed = ['name', 'description', 'origin', 'destination', 'stops', 'fare', 'is_active'];
    for (const key of allowed) {
      if (updates[key] !== undefined) {
        fields.push(`${key} = $${idx++}`);
        values.push(key === 'stops' ? JSON.stringify(updates[key]) : updates[key]);
      }
    }
    if (fields.length === 0) throw new Error('No valid fields to update');
    fields.push(`updated_at = NOW()`);
    
    const route = await routeRepository.updateRoute(id, fields, values);
    if (!route) throw new Error('Route not found');
    return route;
  }

  async deleteRoute(id) {
    const result = await routeRepository.deleteRoute(id);
    if (!result) throw new Error('Route not found');
    return { deleted: true };
  }

  async getBusesByRoute(routeId) {
    return await routeRepository.getBusesByRoute(routeId);
  }
}

module.exports = new RouteService();