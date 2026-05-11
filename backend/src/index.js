require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const { pool } = require('./config/database');
const errorHandler = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimiter');
const initializeSocket = require('./sockets/socketHandler');

// ─── Route imports ────────────────────────────────────────────────────────────
const authRoutes    = require('./routes/auth.routes');
const busRoutes     = require('./routes/bus.routes');
const routeRoutes   = require('./routes/route.routes');
const locationRoutes = require('./routes/location.routes');
const adminRoutes   = require('./routes/admin.routes');

const app = express();
const httpServer = http.createServer(app);

// ─── Socket.IO ────────────────────────────────────────────────────────────────
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || '*',
    methods: ['GET', 'POST'],
    credentials: true
  },
  transports: ['websocket', 'polling'],
  pingInterval: 10000,
  pingTimeout: 5000
});
app.set('io', io);

// ─── Core Middleware ──────────────────────────────────────────────────────────
app.use(cors({ origin: process.env.CLIENT_URL || '*', credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/api', apiLimiter);   // global rate limit on all /api routes

if (process.env.NODE_ENV === 'development') {
  app.use((req, _res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
  });
}

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      status: 'healthy',
      service: 'Smart Bus Rwanda API',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      database: 'connected',
      connected_sockets: io.engine.clientsCount
    });
  } catch {
    res.status(503).json({ status: 'unhealthy', database: 'disconnected' });
  }
});

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/auth',     authRoutes);
app.use('/api/buses',    busRoutes);
app.use('/api/routes',   routeRoutes);
app.use('/api/location', locationRoutes);
app.use('/api/admin',    adminRoutes);

// ─── 404 ──────────────────────────────────────────────────────────────────────
app.use((_req, res) => res.status(404).json({ success: false, message: 'Endpoint not found' }));

// ─── Error Handler ────────────────────────────────────────────────────────────
app.use(errorHandler);

// ─── Socket.IO ────────────────────────────────────────────────────────────────
initializeSocket(io);

// ─── Start ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => {
  console.log(`
        Smart Bus Rwanda - Backend Server         
  REST API  : http://localhost:${PORT}                   
  WebSocket : ws://localhost:${PORT}                     
  Health    : http://localhost:${PORT}/health            
  Env       : ${(process.env.NODE_ENV || 'development').padEnd(38)}
  `);
});

// ─── Graceful Shutdown ────────────────────────────────────────────────────────
process.on('SIGTERM', async () => {
  console.log('SIGTERM: shutting down...');
  await pool.end();
  httpServer.close(() => { console.log('Server closed.'); process.exit(0); });
});
process.on('unhandledRejection', (err) => console.error('Unhandled rejection:', err));

module.exports = { app, httpServer, io };