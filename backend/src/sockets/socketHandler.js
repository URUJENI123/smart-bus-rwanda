const jwt = require('jsonwebtoken');
const locationService = require('../services/locationService');
const busService = require('../services/busService');

// ── Per-driver bus cache (avoids a DB query on every 5s GPS ping) ──────────
// Cache entry: { bus, fetchedAt }  — refreshed every 60 seconds
const driverBusCache = new Map();

const getCachedBus = async (driverId) => {
  const cached = driverBusCache.get(driverId);
  if (cached && Date.now() - cached.fetchedAt < 60_000) return cached.bus;

  const bus = await busService.getBusByDriver(driverId);
  driverBusCache.set(driverId, { bus, fetchedAt: Date.now() });
  return bus;
};

const clearDriverCache = (driverId) => driverBusCache.delete(driverId);

// ─────────────────────────────────────────────────────────────────────────────
const initializeSocket = (io) => {

  // ── JWT auth middleware ───────────────────────────────────────────────────
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) return next(new Error('Authentication token required'));
    try {
      socket.user = jwt.verify(token, process.env.JWT_SECRET);
      next();
    } catch {
      next(new Error('Invalid or expired token'));
    }
  });

  // ── Connection ────────────────────────────────────────────────────────────
  io.on('connection', async (socket) => {
    const { id: userId, email, role } = socket.user;
    console.log(` ${role.toUpperCase()} connected: ${email} [${socket.id}]`);

    socket.join('all_users');
    if (role === 'driver') socket.join('drivers');
    if (role === 'admin')  socket.join('admins');

    // Send current active buses on connect
    try {
      const activeBuses = await locationService.getAllActiveBusLocations();
      socket.emit('active:buses', activeBuses);
    } catch (err) {
      console.error('active:buses error:', err.message);
    }

    // ── GPS location update (driver only) ─────────────────────────────────
    socket.on('location:update', async (data) => {
      if (role !== 'driver') {
        return socket.emit('error', { message: 'Only drivers can send locations' });
      }

      const { latitude, longitude, speed = 0, heading = 0, accuracy } = data;
      if (latitude == null || longitude == null) {
        return socket.emit('error', { message: 'latitude and longitude are required' });
      }

      try {
        const bus = await getCachedBus(userId);
        if (!bus) return socket.emit('error', { message: 'No bus assigned to you' });

        await locationService.updateLocation({ busId: bus.id, driverId: userId, latitude, longitude, speed, heading, accuracy });

        const payload = {
          busId:       bus.id,
          plateNumber: bus.plate_number,
          routeId:     bus.route_id,
          routeName:   bus.route_name,
          latitude, longitude, speed, heading,
          timestamp:   new Date().toISOString()
        };

        io.emit('bus:location', payload);
        socket.emit('location:ack', { saved: true, timestamp: payload.timestamp });

      } catch (err) {
        console.error(`GPS error [${email}]:`, err.message);
        socket.emit('error', { message: 'Failed to save location' });
      }
    });

    // ── Start trip ─────────────────────────────────────────────────────────
    socket.on('trip:start', async () => {
      if (role !== 'driver') return;
      try {
        clearDriverCache(userId);
        const bus = await getCachedBus(userId);
        if (!bus) return socket.emit('error', { message: 'No bus assigned to you' });

        const trip = await locationService.startTrip(bus.id, userId);
        socket.emit('trip:started', { tripId: trip.id, busId: bus.id });
        io.emit('bus:trip_started', { busId: bus.id, tripId: trip.id, plateNumber: bus.plate_number });
        console.log(` Trip started: Bus ${bus.plate_number}`);
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    // ── End trip ───────────────────────────────────────────────────────────
    socket.on('trip:end', async () => {
      if (role !== 'driver') return;
      try {
        const bus = await getCachedBus(userId);
        if (!bus) return socket.emit('error', { message: 'No bus assigned to you' });

        const result = await locationService.endTrip(bus.id, userId);
        clearDriverCache(userId);
        socket.emit('trip:ended', { busId: bus.id, tripId: result.trip_id });
        io.emit('bus:trip_ended', { busId: bus.id, plateNumber: bus.plate_number });
        console.log(` Trip ended: Bus ${bus.plate_number}`);
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    // ── Cancel trip ────────────────────────────────────────────────────────
    socket.on('trip:cancel', async () => {
      if (role !== 'driver') return;
      try {
        const bus = await getCachedBus(userId);
        if (!bus) return socket.emit('error', { message: 'No bus assigned to you' });

        const result = await locationService.cancelTrip(bus.id, userId);
        clearDriverCache(userId);
        socket.emit('trip:cancelled', { busId: bus.id });
        io.emit('bus:trip_cancelled', { busId: bus.id, plateNumber: bus.plate_number });
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    // ── Route subscription ─────────────────────────────────────────────────
    socket.on('subscribe:route', (routeId) => {
      if (typeof routeId === 'string' && routeId.length < 100) {
        socket.join(`route:${routeId}`);
      }
    });

    socket.on('unsubscribe:route', (routeId) => {
      socket.leave(`route:${routeId}`);
    });

    // ── Disconnect ─────────────────────────────────────────────────────────
    socket.on('disconnect', (reason) => {
      console.log(` ${role.toUpperCase()} disconnected: ${email} [${reason}]`);
      if (role === 'driver') clearDriverCache(userId);
    });
  });
};

module.exports = initializeSocket;