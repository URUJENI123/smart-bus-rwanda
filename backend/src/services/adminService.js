const { query } = require('../config/database');
const bcrypt = require('bcryptjs');

class AdminService {
  // ─── Dashboard Stats ──────────────────────────────────────────────────────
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

  // ─── List All Users ───────────────────────────────────────────────────────
  async getAllUsers({ role, is_active, page = 1, limit = 20 }) {
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];
    let idx = 1;

    if (role) { conditions.push(`u.role = $${idx++}`); params.push(role); }
    if (is_active !== undefined) { conditions.push(`u.is_active = $${idx++}`); params.push(is_active); }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await query(`SELECT COUNT(*) FROM users u ${where}`, params);
    const total = parseInt(countRes.rows[0].count);

    params.push(limit, offset);
    const result = await query(`
      SELECT u.id, u.name, u.email, u.role, u.phone, u.is_active, u.created_at,
             b.plate_number as assigned_bus, b.status as bus_status
      FROM users u
      LEFT JOIN buses b ON b.driver_id = u.id AND u.role = 'driver'
      ${where}
      ORDER BY u.created_at DESC
      LIMIT $${idx++} OFFSET $${idx++}
    `, params);

    return {
      users: result.rows,
      pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / limit) }
    };
  }

  // ─── Update User ──────────────────────────────────────────────────────────
  async updateUser(id, updates) {
    const allowed = ['name', 'phone', 'role', 'is_active'];
    const fields = [];
    const values = [];
    let idx = 1;

    for (const key of allowed) {
      if (updates[key] !== undefined) {
        fields.push(`${key} = $${idx++}`);
        values.push(updates[key]);
      }
    }
    if (fields.length === 0) throw new Error('No valid fields to update');

    // Hash password if provided
    if (updates.password) {
      fields.push(`password = $${idx++}`);
      values.push(await bcrypt.hash(updates.password, 12));
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const result = await query(
      `UPDATE users SET ${fields.join(', ')} WHERE id = $${idx} RETURNING id, name, email, role, phone, is_active`,
      values
    );
    if (result.rows.length === 0) throw new Error('User not found');
    return result.rows[0];
  }

  // ─── Delete / Deactivate User ─────────────────────────────────────────────
  async deactivateUser(id) {
    const result = await query(
      `UPDATE users SET is_active = false, updated_at = NOW() WHERE id = $1 RETURNING id`,
      [id]
    );
    if (result.rows.length === 0) throw new Error('User not found');
    return { deactivated: true };
  }

  // ─── Get All Trips ────────────────────────────────────────────────────────
  async getAllTrips({ status, bus_id, driver_id, page = 1, limit = 20 }) {
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];
    let idx = 1;

    if (status) { conditions.push(`t.status = $${idx++}`); params.push(status); }
    if (bus_id) { conditions.push(`t.bus_id = $${idx++}`); params.push(bus_id); }
    if (driver_id) { conditions.push(`t.driver_id = $${idx++}`); params.push(driver_id); }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRes = await query(`SELECT COUNT(*) FROM trips t ${where}`, params);
    const total = parseInt(countRes.rows[0].count);

    params.push(limit, offset);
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
      LIMIT $${idx++} OFFSET $${idx++}
    `, params);

    return {
      trips: result.rows,
      pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / limit) }
    };
  }

  // ─── Get Live Bus Map Snapshot ────────────────────────────────────────────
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

module.exports = new AdminService();