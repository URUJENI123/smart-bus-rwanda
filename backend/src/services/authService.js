const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../config/database');

class AuthService {
  // ─── Register New User ───────────────────────────────────────────────────
  async register({ name, email, password, role = 'user', phone }) {
    const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      throw new Error('Email already registered');
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const result = await query(
      `INSERT INTO users (name, email, password, role, phone)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, email, role, phone, created_at`,
      [name, email, hashedPassword, role, phone]
    );

    const user = result.rows[0];
    const token = this.generateToken(user);

    return { user, token };
  }

  // ─── Login ───────────────────────────────────────────────────────────────
  async login({ email, password }) {
    const result = await query(
      'SELECT id, name, email, password, role, phone, is_active FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      throw new Error('Invalid email or password');
    }

    const user = result.rows[0];

    if (!user.is_active) {
      throw new Error('Account has been deactivated');
    }

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      throw new Error('Invalid email or password');
    }

    delete user.password;
    const token = this.generateToken(user);

    return { user, token };
  }

  // ─── Generate JWT ─────────────────────────────────────────────────────────
  generateToken(user) {
    return jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
  }

  // ─── Get Profile ──────────────────────────────────────────────────────────
  async getProfile(userId) {
    const result = await query(
      `SELECT u.id, u.name, u.email, u.role, u.phone, u.is_active, u.created_at,
              b.id as bus_id, b.plate_number, b.status as bus_status
       FROM users u
       LEFT JOIN buses b ON b.driver_id = u.id
       WHERE u.id = $1`,
      [userId]
    );

    if (result.rows.length === 0) throw new Error('User not found');
    return result.rows[0];
  }
}

module.exports = new AuthService();

