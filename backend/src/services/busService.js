const busRepository = require('../repositories/bus.repository');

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

    return await busRepository.getAllBuses(params, where);
  }

  async getBusById(id) {
    const bus = await busRepository.getBusById(id);
    if (!bus) throw new Error('Bus not found');
    return bus;
  }

  async createBus({ plate_number, name, capacity, driver_id, route_id }) {
    const existing = await busRepository.findBusByPlateNumber(plate_number);
    if (existing) throw new Error('Plate number already registered');

    // A driver can only be assigned to one bus
    if (driver_id) {
      const driverBus = await busRepository.findBusByDriverId(driver_id);
      if (driverBus) throw new Error('Driver is already assigned to another bus');
    }

    return await busRepository.createBus({ plate_number, name, capacity, driver_id, route_id });
  }

  async updateBus(id, updates) {
    const allowed = ['name', 'capacity', 'driver_id', 'route_id', 'is_active', 'status'];
    const fields = [];
    const values = [];
    let idx = 1;

    // Validate driver not already on another bus
    if (updates.driver_id) {
      const driverBus = await busRepository.findBusByDriverIdExcludingCurrent(updates.driver_id, id);
      if (driverBus) throw new Error('Driver is already assigned to another bus');
    }

    for (const key of allowed) {
      if (updates[key] !== undefined) {
        fields.push(`${key} = $${idx++}`);
        values.push(updates[key]);
      }
    }
    if (fields.length === 0) throw new Error('No valid fields to update');

    fields.push(`updated_at = NOW()`);

    const bus = await busRepository.updateBus(id, fields, values);
    if (!bus) throw new Error('Bus not found');
    return bus;
  }

  async deleteBus(id) {
    // Soft-delete: deactivate instead of hard delete to preserve trip history
    const result = await busRepository.deleteBus(id);
    if (!result) throw new Error('Bus not found');
    return { deleted: true };
  }

  async getBusByDriver(driverId) {
    return await busRepository.getBusByDriver(driverId);
  }
}

module.exports = new BusService();