const { query } = require('../config/database');

class RouteService {
  async getAllRoutes(activeOnly = false) {
    let sql = `SELECT * FROM routes`;
    if (activeOnly) sql += ` WHERE is_active = true`;
    sql += ` ORDER BY name ASC`;
    const result = await query(sql);
    return result.rows;
  }

  async getRouteById(id) {
    const result = await query(`SELECT * FROM routes WHERE id = $1`, [id]);
    if (result.rows.length === 0) throw new Error('Route not found');
    return result.rows[0];
  }

  async createRoute({ name, description, origin, destination, stops = [], fare = 0 }) {
    const result = await query(
      `INSERT INTO routes (name, description, origin, destination, stops, fare)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [name, description, origin, destination, JSON.stringify(stops), fare]
    );
    return result.rows[0];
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
    values.push(id);
    const result = await query(
      `UPDATE routes SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`,
      values
    );
    if (result.rows.length === 0) throw new Error('Route not found');
    return result.rows[0];
  }

  async deleteRoute(id) {
    const result = await query('DELETE FROM routes WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) throw new Error('Route not found');
    return { deleted: true };
  }

  async getBusesByRoute(routeId) {
    const result = await query(
      `SELECT b.*, u.name as driver_name,
              bl.latitude, bl.longitude, bl.timestamp as last_seen
       FROM buses b
       LEFT JOIN users u ON u.id = b.driver_id
       LEFT JOIN LATERAL (
         SELECT latitude, longitude, timestamp FROM bus_locations
         WHERE bus_id = b.id ORDER BY timestamp DESC LIMIT 1
       ) bl ON true
       WHERE b.route_id = $1 AND b.is_active = true`,
      [routeId]
    );
    return result.rows;
  }
}

module.exports = new RouteService();