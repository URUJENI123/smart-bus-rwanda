const { query } = require('../config/database');

class LocationService {

  async updateLocation({ busId, driverId, latitude, longitude, speed = 0, heading = 0, accuracy }) {
    const result = await query(`
      INSERT INTO bus_locations (bus_id, driver_id, latitude, longitude, speed, heading, accuracy)
      VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *
    `, [busId, driverId, latitude, longitude, speed, heading, accuracy]);

    await query(
      `UPDATE buses SET status = 'on_trip', updated_at = NOW() WHERE id = $1`,
      [busId]
    );

    return result.rows[0];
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

    if (result.rows.length === 0) throw new Error('No location found for this bus');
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

  async getLocationHistory(busId, limit = 50) {
    const result = await query(
      `SELECT * FROM bus_locations WHERE bus_id = $1 ORDER BY timestamp DESC LIMIT $2`,
      [busId, limit]
    );
    return result.rows;
  }

  async calculateETA(busId, destinationLat, destinationLng) {
    const loc = await query(
      `SELECT latitude, longitude, speed FROM bus_locations
       WHERE bus_id = $1 ORDER BY timestamp DESC LIMIT 1`,
      [busId]
    );
    if (loc.rows.length === 0) {
      return { eta_minutes: null, distance_km: null, message: 'No active location data' };
    }

    const { latitude, longitude, speed } = loc.rows[0];
    const distanceKm = this._haversine(
      parseFloat(latitude), parseFloat(longitude),
      parseFloat(destinationLat), parseFloat(destinationLng)
    );
    const avgSpeed = Math.max(parseFloat(speed) || 0, 20);
    return {
      eta_minutes: Math.round((distanceKm / avgSpeed) * 60),
      distance_km: parseFloat(distanceKm.toFixed(2)),
      speed_kmh: avgSpeed
    };
  }

  async startTrip(busId, driverId) {
    // Guard: cancel if there's already an active trip for this bus
    const existing = await query(
      `SELECT id FROM trips WHERE bus_id = $1 AND status = 'active'`,
      [busId]
    );
    if (existing.rows.length > 0) {
      throw new Error('Bus already has an active trip. End the current trip first.');
    }

    const busResult = await query('SELECT route_id FROM buses WHERE id = $1', [busId]);
    if (busResult.rows.length === 0) throw new Error('Bus not found');

    const trip = await query(`
      INSERT INTO trips (bus_id, driver_id, route_id, status)
      VALUES ($1,$2,$3,'active') RETURNING *
    `, [busId, driverId, busResult.rows[0].route_id]);

    await query(`UPDATE buses SET status = 'on_trip', updated_at = NOW() WHERE id = $1`, [busId]);
    return trip.rows[0];
  }

  async endTrip(busId, driverId) {
    const result = await query(`
      UPDATE trips SET status = 'completed', ended_at = NOW()
      WHERE bus_id = $1 AND driver_id = $2 AND status = 'active'
      RETURNING id
    `, [busId, driverId]);

    if (result.rows.length === 0) throw new Error('No active trip found for this bus/driver');

    await query(`UPDATE buses SET status = 'idle', updated_at = NOW() WHERE id = $1`, [busId]);
    return { ended: true, trip_id: result.rows[0].id };
  }

  async cancelTrip(busId, driverId) {
    const result = await query(`
      UPDATE trips SET status = 'cancelled', ended_at = NOW()
      WHERE bus_id = $1 AND driver_id = $2 AND status = 'active'
      RETURNING id
    `, [busId, driverId]);

    if (result.rows.length === 0) throw new Error('No active trip found');
    await query(`UPDATE buses SET status = 'idle', updated_at = NOW() WHERE id = $1`, [busId]);
    return { cancelled: true, trip_id: result.rows[0].id };
  }

  _haversine(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
}

module.exports = new LocationService();