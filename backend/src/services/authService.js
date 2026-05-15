const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const authRepository = require('../repositories/auth.repository');

class AuthService {
  // ─── Register New User ───────────────────────────────────────────────────
  async register({ name, email, password, role = 'user', phone }) {
    const existing = await authRepository.findUserByEmail(email);
    if (existing) {
      throw new Error('Email already registered');
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await authRepository.createUser({ name, email, password: hashedPassword, role, phone });
    const token = this.generateToken(user);

    return { user, token };
  }

  // ─── Login ───────────────────────────────────────────────────────────────
  async login({ email, password }) {
    const user = await authRepository.findUserWithPasswordByEmail(email);

    if (!user) {
      throw new Error('Invalid email or password');
    }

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
    const user = await authRepository.findUserById(userId);
    if (!user) throw new Error('User not found');
    return user;
  }
}

module.exports = new AuthService();

