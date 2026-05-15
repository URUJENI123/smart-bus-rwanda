const bcrypt = require('bcryptjs');
const adminRepository = require('../repositories/admin.repository');

class AdminService {
  // ─── Dashboard Stats ──────────────────────────────────────────────────────
  async getDashboardStats() {
    return await adminRepository.getDashboardStats();
  }

  // ─── List All Users ───────────────────────────────────────────────────────
  async getAllUsers({ role, is_active, page = 1, limit = 20 }) {
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];
    let idx = 1;

    if (role) { conditions.push(`u.role = $${idx++}`); params.push(role); }
    if (is_active !== undefined) { conditions.push(`u.is_active = $${idx++}`); params.push(is_active); }

    const { users, total } = await adminRepository.getAllUsers({ 
      role, 
      is_active, 
      page, 
      limit, 
      offset, 
      conditions, 
      params 
    });

    return {
      users,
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

    const user = await adminRepository.updateUser(id, fields, values);
    if (!user) throw new Error('User not found');
    return user;
  }

  // ─── Delete / Deactivate User ─────────────────────────────────────────────
  async deactivateUser(id) {
    const result = await adminRepository.deactivateUser(id);
    if (!result) throw new Error('User not found');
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

    const { trips, total } = await adminRepository.getAllTrips({ 
      status, 
      bus_id, 
      driver_id, 
      page, 
      limit, 
      offset, 
      conditions, 
      params 
    });

    return {
      trips,
      pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / limit) }
    };
  }

  // ─── Get Live Bus Map Snapshot ────────────────────────────────────────────
  async getLiveBusSnapshot() {
    return await adminRepository.getLiveBusSnapshot();
  }
}

module.exports = new AdminService();