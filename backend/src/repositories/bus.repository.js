const { query } = require('../config/database');

class BusRepository {
  async getAllBuses(params, where) {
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
      LEFT JOIN users u ON u.id = b.driver_id
      LEFT JOIN routes r ON r.id = b.route_id
      WHERE b.id = $1
    `, [id]);
    return result.rows[0];
  }

  async findBusByPlateNumber(plateNumber) {
    const result = await query('SELECT id FROM buses WHERE plate_number = $1', [plateNumber]);
    return result.rows[0];
  }

  async findBusByDriverId(driverId) {
    const result = await query('SELECT id FROM buses WHERE driver_id = $1 AND is_active = true', [driverId]);
    return result.rows[0];
  }

  async findBusByDriverIdExcludingCurrent(driverId, busId) {
    const result = await query(
      'SELECT id FROM buses WHERE driver_id = $1 AND is_active = true AND id != $2',
      [driverId, busId]
    );
    return result.rows[0];
  }

  async createBus({ plate_number, name, capacity, driver_id, route_id }) {
    const result = await query(`
      INSERT INTO buses (plate_number, name, capacity, driver_id, route_id)
      VALUES ($1,$2,$3,$4,$5) RETURNING *
    `, [plate_number, name, capacity || 30, driver_id || null, route_id || null]);
    return result.rows[0];
  }

  async updateBus(id, fields, values) {
    const result = await query(
      `UPDATE buses SET ${fields.join(', ')} WHERE id = $${values.length + 1} RETURNING *`,
      [...values, id]
    );
    return result.rows[0];
  }

  async deleteBus(id) {
    const result = await query(
      `UPDATE buses SET is_active = false, status = 'offline', updated_at = NOW()
       WHERE id = $1 RETURNING id`,
      [id]
    );
    return result.rows[0];
  }

  async getBusByDriver(driverId) {
    const result = await query(`
      SELECT b.*, r.name AS route_name, r.origin, r.destination, r.stops, r.fare
      FROM buses b
      LEFT JOIN routes r ON r.id = b.route_id
      WHERE b.driver_id = $1 AND b.is_active = true
      LIMIT 1
    `, [driverId]);
    return result.rows[0];
  }
}

module.exports = new BusRepository();
