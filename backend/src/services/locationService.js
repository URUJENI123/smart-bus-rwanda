const locationRepository = require('../repositories/location.repository');

class LocationService {

  async updateLocation({ busId, driverId, latitude, longitude, speed = 0, heading = 0, accuracy }) {
    const location = await locationRepository.insertLocation({ busId, driverId, latitude, longitude, speed, heading, accuracy });
    
    await locationRepository.updateBusStatus(busId, 'on_trip');

    return location;
  }

  async getLatestLocation(busId) {
    const location = await locationRepository.getLatestLocation(busId);
    if (!location) throw new Error('No location found for this bus');
    return location;
  }

  async getAllActiveBusLocations() {
    return await locationRepository.getAllActiveBusLocations();
  }

  async getLocationHistory(busId, limit = 50) {
    return await locationRepository.getLocationHistory(busId, limit);
  }

  async calculateETA(busId, destinationLat, destinationLng) {
    const loc = await locationRepository.getLatestLocationForETA(busId);
    if (!loc) {
      return { eta_minutes: null, distance_km: null, message: 'No active location data' };
    }

    const { latitude, longitude, speed } = loc;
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
    const existing = await locationRepository.findActiveTripByBus(busId);
    if (existing) {
      throw new Error('Bus already has an active trip. End the current trip first.');
    }

    const busResult = await locationRepository.getBusRouteId(busId);
    if (!busResult) throw new Error('Bus not found');

    const trip = await locationRepository.insertTrip({ 
      busId, 
      driverId, 
      routeId: busResult.route_id 
    });

    await locationRepository.updateBusStatus(busId, 'on_trip');
    return trip;
  }

  async endTrip(busId, driverId) {
    const result = await locationRepository.endTrip(busId, driverId);

    if (!result) throw new Error('No active trip found for this bus/driver');

    await locationRepository.updateBusStatus(busId, 'idle');
    return { ended: true, trip_id: result.id };
  }

  async cancelTrip(busId, driverId) {
    const result = await locationRepository.cancelTrip(busId, driverId);

    if (!result) throw new Error('No active trip found');
    await locationRepository.updateBusStatus(busId, 'idle');
    return { cancelled: true, trip_id: result.id };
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