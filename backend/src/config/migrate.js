require('dotenv').config();
const { pool } = require('./database');

const migrate = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    // ── users ──────────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name       VARCHAR(100) NOT NULL,
        email      VARCHAR(150) UNIQUE NOT NULL,
        password   VARCHAR(255) NOT NULL,
        role       VARCHAR(20) NOT NULL DEFAULT 'user'
                     CHECK (role IN ('user','driver','admin')),
        phone      VARCHAR(20),
        is_active  BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // ── routes ─────────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS routes (
        id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name        VARCHAR(100) UNIQUE NOT NULL,
        description TEXT,
        origin      VARCHAR(150) NOT NULL,
        destination VARCHAR(150) NOT NULL,
        stops       JSONB DEFAULT '[]',
        fare        DECIMAL(10,2) DEFAULT 0,
        is_active   BOOLEAN DEFAULT true,
        created_at  TIMESTAMP DEFAULT NOW(),
        updated_at  TIMESTAMP DEFAULT NOW()
      )
    `);

    // ── buses ──────────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS buses (
        id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        plate_number VARCHAR(20) UNIQUE NOT NULL,
        name         VARCHAR(100),
        capacity     INTEGER DEFAULT 30,
        driver_id    UUID REFERENCES users(id) ON DELETE SET NULL,
        route_id     UUID REFERENCES routes(id) ON DELETE SET NULL,
        is_active    BOOLEAN DEFAULT true,
        status       VARCHAR(20) DEFAULT 'idle'
                       CHECK (status IN ('idle','on_trip','offline')),
        created_at   TIMESTAMP DEFAULT NOW(),
        updated_at   TIMESTAMP DEFAULT NOW()
      )
    `);

    // ── bus_locations ──────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS bus_locations (
        id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        bus_id     UUID NOT NULL REFERENCES buses(id) ON DELETE CASCADE,
        driver_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        latitude   DECIMAL(10,8) NOT NULL,
        longitude  DECIMAL(11,8) NOT NULL,
        speed      DECIMAL(5,2) DEFAULT 0,
        heading    DECIMAL(5,2) DEFAULT 0,
        accuracy   DECIMAL(5,2),
        timestamp  TIMESTAMP DEFAULT NOW()
      )
    `);

    // ── trips ──────────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS trips (
        id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        bus_id     UUID NOT NULL REFERENCES buses(id) ON DELETE CASCADE,
        driver_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        route_id   UUID REFERENCES routes(id) ON DELETE SET NULL,
        status     VARCHAR(20) DEFAULT 'active'
                     CHECK (status IN ('active','completed','cancelled')),
        started_at TIMESTAMP DEFAULT NOW(),
        ended_at   TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // ── indexes ────────────────────────────────────────────────────────────
    await client.query(`CREATE INDEX IF NOT EXISTS idx_bus_locations_bus_id    ON bus_locations(bus_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_bus_locations_timestamp ON bus_locations(timestamp DESC)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_buses_driver_id         ON buses(driver_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_buses_route_id          ON buses(route_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_trips_bus_id            ON trips(bus_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_trips_status            ON trips(status)`);

    // ── seed admin ─────────────────────────────────────────────────────────
    const bcrypt = require('bcryptjs');
    await client.query(`
      INSERT INTO users (name, email, password, role, phone)
      VALUES ('Admin', 'admin@smartbus.rw', $1, 'admin', '+250788000001')
      ON CONFLICT (email) DO NOTHING
    `, [await bcrypt.hash('Admin@123', 12)]);

    // ── seed routes ────────────────────────────────────────────────────────
    await client.query(`
      INSERT INTO routes (name, origin, destination, fare, stops) VALUES
        ('Kigali City - Remera',   'Kigali City Center', 'Remera',           300, '["Nyarugenge","Kimironko Junction","Remera"]'),
        ('Kigali - Nyabugogo',     'Kigali City Center', 'Nyabugogo',        250, '["Kacyiru","Kimisagara","Nyabugogo"]'),
        ('Kigali - Kanombe',       'Kigali City Center', 'Kanombe Airport',  500, '["Gikondo","Kabuye","Kanombe"]'),
        ('Kigali - Kimironko',     'Kigali City Center', 'Kimironko Market', 300, '["Remera","Kibagabaga","Kimironko"]'),
        ('Kigali - Kicukiro',      'Kigali City Center', 'Kicukiro',         200, '["Gikondo","Niboye","Kicukiro"]')
      ON CONFLICT (name) DO NOTHING
    `);

    await client.query('COMMIT');
    console.log(' Migration completed successfully');
    console.log('   Admin: admin@smartbus.rw / Admin@123');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(' Migration failed:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
};

migrate().catch((err) => { console.error(err); process.exit(1); });