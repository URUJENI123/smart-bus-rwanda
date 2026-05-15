const { query } = require('../config/database');

class LocationRepository {
  async insertLocation({ busId, driverId, latitude, longitude, speed, heading, accuracy }) {
    const result = await query(`
      INSERT INTO bus_locations (bus_id, driver_id, latitude, longitude, speed, heading, accuracy)
      VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *
    `, [busId, driverId, latitude, longitude, speed, heading, accuracy]);
    return result.rows[0];
  }

  async updateBusStatus(busId, status) {
    const result = await query(
      `UPDATE buses SET status = $1, updated_at = NOW() WHERE id = $2`,
      [status, busId]
    );
    return result;
  }

  async getLatestLocation(busId) {
    const result = await query(`
      SELECT bl.*, b.plate_number, b.status, r.name AS route_name
      FROM bus_locations bl
      JOIN  buses  b ON b.id = bl.bus_id
      LEFT JOIN routes r ON r.id = b.route_id
      WHERE bl.bus_id = $1
      ORDER BY bl.timestamp DESC
      LIMIT 1
    `, [busId]);
    return result.rows[0];
  }

  async getAllActiveBusLocations() {
    const result = await query(`
      SELECT DISTINCT ON (b.id)
        b.id AS bus_id, b.plate_number, b.status, b.capacity,
        u.name AS driver_name,
        r.name AS route_name, r.origin, r.destination,
        bl.latitude, bl.longitude, bl.speed, bl.heading, bl.timestamp
      FROM buses b
      LEFT JOIN users  u  ON u.id = b.driver_id
      LEFT JOIN routes r  ON r.id = b.route_id
      LEFT JOIN bus_locations bl ON bl.bus_id = b.id
      WHERE b.is_active = true
        AND b.status = 'on_trip'
        AND bl.timestamp > NOW() - INTERVAL '5 minutes'
      ORDER BY b.id, bl.timestamp DESC
    `);
    return result.rows;
  }

  async getLocationHistory(busId, limit) {
    const result = await query(
      `SELECT * FROM bus_locations WHERE bus_id = $1 ORDER BY timestamp DESC LIMIT $2`,
      [busId, limit]
    );
    return result.rows;
  }

  async getLatestLocationForETA(busId) {
    const result = await query(
      `SELECT latitude, longitude, speed FROM bus_locations
       WHERE bus_id = $1 ORDER BY timestamp DESC LIMIT 1`,
      [busId]
    );
    return result.rows[0];
  }

  async findActiveTripByBus(busId) {
    const result = await query(
      `SELECT id FROM trips WHERE bus_id = $1 AND status = 'active'`,
      [busId]
    );
    return result.rows[0];
  }

  async getBusRouteId(busId) {
    const result = await query('SELECT route_id FROM buses WHERE id = $1', [busId]);
    return result.rows[0];
  }

  async insertTrip({ busId, driverId, routeId }) {
    const result = await query(`
      INSERT INTO trips (bus_id, driver_id, route_id, status)
      VALUES ($1,$2,$3,'active') RETURNING *
    `, [busId, driverId, routeId]);
    return result.rows[0];
  }

  async endTrip(busId, driverId) {
    const result = await query(`
      UPDATE trips SET status = 'completed', ended_at = NOW()
      WHERE bus_id = $1 AND driver_id = $2 AND status = 'active'
      RETURNING id
    `, [busId, driverId]);
    return result.rows[0];
  }

  async cancelTrip(busId, driverId) {
    const result = await query(`
      UPDATE trips SET status = 'cancelled', ended_at = NOW()
      WHERE bus_id = $1 AND driver_id = $2 AND status = 'active'
      RETURNING id
    `, [busId, driverId]);
    return result.rows[0];
  }
}

module.exports = new LocationRepository();
