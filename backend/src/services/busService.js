const { query } = require('../config/database');

class BusService {

  async getAllBuses(filters = {}) {
    const params = [];
    let idx = 1;
    let where = 'WHERE 1=1';

    if (filters.is_active !== undefined) {
      where += ` AND b.is_active = $${idx++}`;
      params.push(filters.is_active);
    }
    if (filters.route_id) {
      where += ` AND b.route_id = $${idx++}`;
      params.push(filters.route_id);
    }
    if (filters.status) {
      where += ` AND b.status = $${idx++}`;
      params.push(filters.status);
    }

    const result = await query(`
      SELECT b.*,
             u.name  AS driver_name,  u.phone AS driver_phone,
             r.name  AS route_name,   r.origin, r.destination,
             bl.latitude, bl.longitude, bl.speed,
             bl.timestamp AS last_location_time
      FROM buses b
      LEFT JOIN users  u  ON u.id = b.driver_id
      LEFT JOIN routes r  ON r.id = b.route_id
      LEFT JOIN LATERAL (
        SELECT latitude, longitude, speed, timestamp
        FROM bus_locations
        WHERE bus_id = b.id
        ORDER BY timestamp DESC
        LIMIT 1
      ) bl ON (true)
      ${where}
      ORDER BY b.created_at DESC
    `, params);

    return result.rows;
  }

  async getBusById(id) {
    const result = await query(`
      SELECT b.*,
             u.name  AS driver_name,  u.phone AS driver_phone, u.email AS driver_email,
             r.name  AS route_name,   r.origin, r.destination, r.stops, r.fare
      FROM buses b
      LEFT JOIN users  u ON u.id = b.driver_id
      LEFT JOIN routes r ON r.id = b.route_id
      WHERE b.id = $1
    `, [id]);

    if (result.rows.length === 0) throw new Error('Bus not found');
    return result.rows[0];
  }

  async createBus({ plate_number, name, capacity, driver_id, route_id }) {
    const existing = await query('SELECT id FROM buses WHERE plate_number = $1', [plate_number]);
    if (existing.rows.length > 0) throw new Error('Plate number already registered');

    // A driver can only be assigned to one bus
    if (driver_id) {
      const driverBus = await query('SELECT id FROM buses WHERE driver_id = $1 AND is_active = true', [driver_id]);
      if (driverBus.rows.length > 0) throw new Error('Driver is already assigned to another bus');
    }

    const result = await query(`
      INSERT INTO buses (plate_number, name, capacity, driver_id, route_id)
      VALUES ($1,$2,$3,$4,$5) RETURNING *
    `, [plate_number, name, capacity || 30, driver_id || null, route_id || null]);

    return result.rows[0];
  }

  async updateBus(id, updates) {
    const allowed = ['name', 'capacity', 'driver_id', 'route_id', 'is_active', 'status'];
    const fields = [];
    const values = [];
    let idx = 1;

    // Validate driver not already on another bus
    if (updates.driver_id) {
      const driverBus = await query(
        'SELECT id FROM buses WHERE driver_id = $1 AND is_active = true AND id != $2',
        [updates.driver_id, id]
      );
      if (driverBus.rows.length > 0) throw new Error('Driver is already assigned to another bus');
    }

    for (const key of allowed) {
      if (updates[key] !== undefined) {
        fields.push(`${key} = $${idx++}`);
        values.push(updates[key]);
      }
    }
    if (fields.length === 0) throw new Error('No valid fields to update');

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const result = await query(
      `UPDATE buses SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`,
      values
    );
    if (result.rows.length === 0) throw new Error('Bus not found');
    return result.rows[0];
  }

  async deleteBus(id) {
    // Soft-delete: deactivate instead of hard delete to preserve trip history
    const result = await query(
      `UPDATE buses SET is_active = false, status = 'offline', updated_at = NOW()
       WHERE id = $1 RETURNING id`,
      [id]
    );
    if (result.rows.length === 0) throw new Error('Bus not found');
    return { deleted: true };
  }

  async getBusByDriver(driverId) {
    const result = await query(`
      SELECT b.*, r.name AS route_name, r.origin, r.destination, r.stops, r.fare
      FROM buses b
      LEFT JOIN routes r ON r.id = b.route_id
      WHERE b.driver_id = $1 AND b.is_active = true
      LIMIT 1
    `, [driverId]);
    return result.rows[0] || null;
  }
}

module.exports = new BusService();