const { query } = require('../config/database');

class AuthRepository {
  async findUserByEmail(email) {
    const result = await query('SELECT id FROM users WHERE email = $1', [email]);
    return result.rows[0];
  }

  async createUser({ name, email, password, role, phone }) {
    const result = await query(
      `INSERT INTO users (name, email, password, role, phone)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, email, role, phone, created_at`,
      [name, email, password, role, phone]
    );
    return result.rows[0];
  }

  async findUserWithPasswordByEmail(email) {
    const result = await query(
      'SELECT id, name, email, password, role, phone, is_active FROM users WHERE email = $1',
      [email]
    );
    return result.rows[0];
  }

  async findUserById(userId) {
    const result = await query(
      `SELECT u.id, u.name, u.email, u.role, u.phone, u.is_active, u.created_at,
              b.id as bus_id, b.plate_number, b.status as bus_status
       FROM users u
       LEFT JOIN buses b ON b.driver_id = u.id
       WHERE u.id = $1`,
      [userId]
    );
    return result.rows[0];
  }
}

module.exports = new AuthRepository();
