const locationService = require('../services/locationService');
const busService = require('../services/busService');

class LocationController {
  // Driver sends GPS (REST fallback - primary via WebSocket)
  async updateLocation(req, res) {
    try {
      const { latitude, longitude, speed, heading, accuracy } = req.body;
      if (!latitude || !longitude) {
        return res.status(400).json({ success: false, message: 'latitude and longitude required' });
      }

      const bus = await busService.getBusByDriver(req.user.id);
      if (!bus) return res.status(404).json({ success: false, message: 'No bus assigned to you' });

      const location = await locationService.updateLocation({
        busId: bus.id,
        driverId: req.user.id,
        latitude, longitude, speed, heading, accuracy
      });

      // Emit via socket if available
      if (req.app.get('io')) {
        req.app.get('io').emit('bus:location', {
          busId: bus.id,
          plateNumber: bus.plate_number,
          routeId: bus.route_id,
          routeName: bus.route_name,
          latitude, longitude, speed, heading,
          timestamp: location.timestamp
        });
      }

      res.json({ success: true, data: location });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  async getLatestLocation(req, res) {
    try {
      const location = await locationService.getLatestLocation(req.params.busId);
      res.json({ success: true, data: location });
    } catch (err) {
      res.status(404).json({ success: false, message: err.message });
    }
  }

  async getAllActiveLocations(req, res) {
    try {
      const locations = await locationService.getAllActiveBusLocations();
      res.json({ success: true, data: locations, count: locations.length });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  async getLocationHistory(req, res) {
    try {
      const limit = parseInt(req.query.limit) || 50;
      const history = await locationService.getLocationHistory(req.params.busId, limit);
      res.json({ success: true, data: history });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  async getETA(req, res) {
    try {
      const { destinationLat, destinationLng } = req.query;
      if (!destinationLat || !destinationLng) {
        return res.status(400).json({ success: false, message: 'destinationLat and destinationLng required' });
      }
      const eta = await locationService.calculateETA(req.params.busId, destinationLat, destinationLng);
      res.json({ success: true, data: eta });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  async startTrip(req, res) {
    try {
      const bus = await busService.getBusByDriver(req.user.id);
      if (!bus) return res.status(404).json({ success: false, message: 'No bus assigned to you' });
      const trip = await locationService.startTrip(bus.id, req.user.id);

      if (req.app.get('io')) {
        req.app.get('io').emit('bus:trip_started', { busId: bus.id, tripId: trip.id, driverId: req.user.id });
      }

      res.json({ success: true, message: 'Trip started', data: trip });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  async endTrip(req, res) {
    try {
      const bus = await busService.getBusByDriver(req.user.id);
      if (!bus) return res.status(404).json({ success: false, message: 'No bus assigned to you' });
      await locationService.endTrip(bus.id, req.user.id);

      if (req.app.get('io')) {
        req.app.get('io').emit('bus:trip_ended', { busId: bus.id, driverId: req.user.id });
      }

      res.json({ success: true, message: 'Trip ended' });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}

module.exports = new LocationController();