const { query } = require('../config/database');

class RouteRepository {
  async getAllRoutes(activeOnly) {
    let sql = `SELECT * FROM routes`;
    if (activeOnly) sql += ` WHERE is_active = true`;
    sql += ` ORDER BY name ASC`;
    const result = await query(sql);
    return result.rows;
  }

  async getRouteById(id) {
    const result = await query(`SELECT * FROM routes WHERE id = $1`, [id]);
    return result.rows[0];
  }

  async createRoute({ name, description, origin, destination, stops, fare }) {
    const result = await query(
      `INSERT INTO routes (name, description, origin, destination, stops, fare)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [name, description, origin, destination, JSON.stringify(stops), fare]
    );
    return result.rows[0];
  }

  async updateRoute(id, fields, values) {
    const result = await query(
      `UPDATE routes SET ${fields.join(', ')} WHERE id = $${values.length + 1} RETURNING *`,
      [...values, id]
    );
    return result.rows[0];
  }

  async deleteRoute(id) {
    const result = await query('DELETE FROM routes WHERE id = $1 RETURNING id', [id]);
    return result.rows[0];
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

module.exports = new RouteRepository();
