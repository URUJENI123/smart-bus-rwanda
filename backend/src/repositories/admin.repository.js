const { query } = require('../config/database');

class AdminRepository {
  async getDashboardStats() {
    const [users, buses, routes, activeBuses, tripsToday, locationsToday] = await Promise.all([
      query(`SELECT COUNT(*) FROM users WHERE is_active = true`),
      query(`SELECT COUNT(*) FROM buses WHERE is_active = true`),
      query(`SELECT COUNT(*) FROM routes WHERE is_active = true`),
      query(`SELECT COUNT(*) FROM buses WHERE status = 'on_trip'`),
      query(`SELECT COUNT(*) FROM trips WHERE DATE(created_at) = CURRENT_DATE`),
      query(`SELECT COUNT(*) FROM bus_locations WHERE timestamp > NOW() - INTERVAL '1 hour'`)
    ]);

    const roleBreakdown = await query(
      `SELECT role, COUNT(*) as count FROM users GROUP BY role`
    );

    const recentTrips = await query(`
      SELECT t.id, t.status, t.started_at, t.ended_at,
             b.plate_number, r.name as route_name, u.name as driver_name
      FROM trips t
      JOIN buses b ON b.id = t.bus_id
      LEFT JOIN routes r ON r.id = t.route_id
      JOIN users u ON u.id = t.driver_id
      ORDER BY t.created_at DESC
      LIMIT 10
    `);

    return {
      totals: {
        users: parseInt(users.rows[0].count),
        buses: parseInt(buses.rows[0].count),
        routes: parseInt(routes.rows[0].count),
        active_buses: parseInt(activeBuses.rows[0].count),
        trips_today: parseInt(tripsToday.rows[0].count),
        location_updates_last_hour: parseInt(locationsToday.rows[0].count)
      },
      role_breakdown: roleBreakdown.rows,
      recent_trips: recentTrips.rows
    };
  }

  async getAllUsers({ role, is_active, page, limit, offset, conditions, params }) {
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    
    const countRes = await query(`SELECT COUNT(*) FROM users u ${where}`, params);
    const total = parseInt(countRes.rows[0].count);

    const finalParams = [...params, limit, offset];
    const result = await query(`
      SELECT u.id, u.name, u.email, u.role, u.phone, u.is_active, u.created_at,
             b.plate_number as assigned_bus, b.status as bus_status
      FROM users u
      LEFT JOIN buses b ON b.driver_id = u.id AND u.role = 'driver'
      ${where}
      ORDER BY u.created_at DESC
      LIMIT $${finalParams.length - 1} OFFSET $${finalParams.length}
    `, finalParams);

    return {
      users: result.rows,
      total
    };
  }

  async updateUser(id, fields, values) {
    const result = await query(
      `UPDATE users SET ${fields.join(', ')} WHERE id = $${values.length + 1} RETURNING id, name, email, role, phone, is_active`,
      [...values, id]
    );
    return result.rows[0];
  }

  async deactivateUser(id) {
    const result = await query(
      `UPDATE users SET is_active = false, updated_at = NOW() WHERE id = $1 RETURNING id`,
      [id]
    );
    return result.rows[0];
  }

  async getAllTrips({ status, bus_id, driver_id, page, limit, offset, conditions, params }) {
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    
    const countRes = await query(`SELECT COUNT(*) FROM trips t ${where}`, params);
    const total = parseInt(countRes.rows[0].count);

    const finalParams = [...params, limit, offset];
    const result = await query(`
      SELECT t.*, b.plate_number, r.name as route_name,
             u.name as driver_name, u.phone as driver_phone,
             EXTRACT(EPOCH FROM (COALESCE(t.ended_at, NOW()) - t.started_at)) / 60 AS duration_minutes
      FROM trips t
      JOIN buses b ON b.id = t.bus_id
      LEFT JOIN routes r ON r.id = t.route_id
      JOIN users u ON u.id = t.driver_id
      ${where}
      ORDER BY t.created_at DESC
      LIMIT $${finalParams.length - 1} OFFSET $${finalParams.length}
    `, finalParams);

    return {
      trips: result.rows,
      total
    };
  }

  async getLiveBusSnapshot() {
    const result = await query(`
      SELECT DISTINCT ON (b.id)
        b.id, b.plate_number, b.status, b.capacity,
        u.name as driver_name, u.phone as driver_phone,
        r.name as route_name, r.origin, r.destination,
        bl.latitude, bl.longitude, bl.speed, bl.heading, bl.timestamp as last_seen
      FROM buses b
      LEFT JOIN users u ON u.id = b.driver_id
      LEFT JOIN routes r ON r.id = b.route_id
      LEFT JOIN bus_locations bl ON bl.bus_id = b.id
      WHERE b.is_active = true
      ORDER BY b.id, bl.timestamp DESC
    `);
    return result.rows;
  }
}

module.exports = new AdminRepository();
