CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS users (
    id         UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
    name       VARCHAR(100) NOT NULL,
    email      VARCHAR(150) NOT NULL,
    password   VARCHAR(255) NOT NULL,          -- bcrypt hash
    role       VARCHAR(20)  NOT NULL DEFAULT 'user'
                            CHECK (role IN ('user', 'driver', 'admin')),
    phone      VARCHAR(20),
    is_active  BOOLEAN      NOT NULL DEFAULT true,
    created_at TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP    NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_users_email UNIQUE (email)
);

COMMENT ON TABLE  users              IS 'All system users: passengers, drivers, and admins.';
COMMENT ON COLUMN users.role         IS 'user = passenger, driver = bus driver, admin = back-office admin.';
COMMENT ON COLUMN users.password     IS 'bcryptjs hash (cost 12). Never stored in plain text.';
COMMENT ON COLUMN users.is_active    IS 'Soft-delete flag. Deactivated users cannot log in.';


CREATE TABLE IF NOT EXISTS routes (
    id          UUID           PRIMARY KEY DEFAULT uuid_generate_v4(),
    name        VARCHAR(100)   NOT NULL,
    description TEXT,
    origin      VARCHAR(150)   NOT NULL,
    destination VARCHAR(150)   NOT NULL,
    stops       JSONB          NOT NULL DEFAULT '[]',   -- e.g. ["Nyarugenge","Remera"]
    fare        DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    is_active   BOOLEAN        NOT NULL DEFAULT true,
    created_at  TIMESTAMP      NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMP      NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_routes_name UNIQUE (name)
);

COMMENT ON TABLE  routes       IS 'Bus routes / corridors operated by Smart Bus Rwanda.';
COMMENT ON COLUMN routes.stops IS 'Ordered JSON array of intermediate stop names along the route.';
COMMENT ON COLUMN routes.fare  IS 'Standard passenger fare in Rwandan Francs (RWF).';


CREATE TABLE IF NOT EXISTS buses (
    id           UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    plate_number VARCHAR(20) NOT NULL,
    name         VARCHAR(100),
    capacity     INTEGER     NOT NULL DEFAULT 30,
    driver_id    UUID        REFERENCES users(id)   ON DELETE SET NULL,
    route_id     UUID        REFERENCES routes(id)  ON DELETE SET NULL,
    is_active    BOOLEAN     NOT NULL DEFAULT true,
    status       VARCHAR(20) NOT NULL DEFAULT 'idle'
                             CHECK (status IN ('idle', 'on_trip', 'offline')),
    created_at   TIMESTAMP   NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMP   NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_buses_plate_number UNIQUE (plate_number)
);

COMMENT ON TABLE  buses             IS 'Physical buses in the fleet.';
COMMENT ON COLUMN buses.driver_id   IS 'FK → users(id). NULL when no driver is assigned. SET NULL on driver deletion.';
COMMENT ON COLUMN buses.route_id    IS 'FK → routes(id). NULL when no route is assigned. SET NULL on route deletion.';
COMMENT ON COLUMN buses.status      IS 'idle = parked/waiting, on_trip = actively running, offline = out of service.';
COMMENT ON COLUMN buses.is_active   IS 'Soft-delete flag. Deactivated buses are hidden from passengers.';


CREATE TABLE IF NOT EXISTS bus_locations (
    id        UUID           PRIMARY KEY DEFAULT uuid_generate_v4(),
    bus_id    UUID           NOT NULL REFERENCES buses(id)  ON DELETE CASCADE,
    driver_id UUID           NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
    latitude  DECIMAL(10, 8) NOT NULL,   -- WGS-84, range  -90 ..  90
    longitude DECIMAL(11, 8) NOT NULL,   -- WGS-84, range -180 .. 180
    speed     DECIMAL(5, 2)  NOT NULL DEFAULT 0.00,   -- km/h
    heading   DECIMAL(5, 2)  NOT NULL DEFAULT 0.00,   -- degrees 0-360
    accuracy  DECIMAL(5, 2),                          -- metres, nullable
    timestamp TIMESTAMP      NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE  bus_locations           IS 'Append-only GPS ping log. Emitted by drivers every ~5 seconds via WebSocket.';
COMMENT ON COLUMN bus_locations.bus_id    IS 'FK → buses(id). Cascades delete so orphan pings are removed with the bus.';
COMMENT ON COLUMN bus_locations.driver_id IS 'FK → users(id). Denormalised for fast driver-history queries.';
COMMENT ON COLUMN bus_locations.speed     IS 'Speed in km/h at time of ping.';
COMMENT ON COLUMN bus_locations.heading   IS 'Compass bearing in degrees (0 = North, 90 = East, …).';
COMMENT ON COLUMN bus_locations.accuracy  IS 'GPS accuracy radius in metres. NULL if device did not report it.';


CREATE TABLE IF NOT EXISTS trips (
    id         UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    bus_id     UUID        NOT NULL REFERENCES buses(id)   ON DELETE CASCADE,
    driver_id  UUID        NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
    route_id   UUID        REFERENCES routes(id)           ON DELETE SET NULL,
    status     VARCHAR(20) NOT NULL DEFAULT 'active'
                           CHECK (status IN ('active', 'completed', 'cancelled')),
    started_at TIMESTAMP   NOT NULL DEFAULT NOW(),
    ended_at   TIMESTAMP,                              -- NULL while trip is active
    created_at TIMESTAMP   NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE  trips            IS 'One row per bus journey. Created on trip:start, closed on trip:end or trip:cancel.';
COMMENT ON COLUMN trips.bus_id     IS 'FK → buses(id). Cascades delete.';
COMMENT ON COLUMN trips.driver_id  IS 'FK → users(id). Cascades delete.';
COMMENT ON COLUMN trips.route_id   IS 'FK → routes(id). SET NULL if route is deleted.';
COMMENT ON COLUMN trips.status     IS 'active = in progress, completed = finished normally, cancelled = aborted.';
COMMENT ON COLUMN trips.ended_at   IS 'NULL while the trip is active. Set when status changes to completed or cancelled.';

CREATE INDEX IF NOT EXISTS idx_bus_locations_bus_id
    ON bus_locations (bus_id);

CREATE INDEX IF NOT EXISTS idx_bus_locations_timestamp
    ON bus_locations (timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_bus_locations_bus_id_timestamp
    ON bus_locations (bus_id, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_buses_driver_id
    ON buses (driver_id);

CREATE INDEX IF NOT EXISTS idx_buses_route_id
    ON buses (route_id);

CREATE INDEX IF NOT EXISTS idx_buses_status
    ON buses (status);

CREATE INDEX IF NOT EXISTS idx_trips_bus_id
    ON trips (bus_id);

CREATE INDEX IF NOT EXISTS idx_trips_driver_id
    ON trips (driver_id);

CREATE INDEX IF NOT EXISTS idx_trips_status
    ON trips (status);

CREATE INDEX IF NOT EXISTS idx_trips_created_at
    ON trips (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_users_role
    ON users (role);

CREATE INDEX IF NOT EXISTS idx_users_is_active
    ON users (is_active);


INSERT INTO users (name, email, password, role, phone)
VALUES (
    'Admin',
    'admin@smartbus.rw',
    '$2a$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',  -- Admin@123
    'admin',
    '+250788000001'
)
ON CONFLICT (email) DO NOTHING;

INSERT INTO routes (name, origin, destination, fare, stops) VALUES
    ('Kigali City - Remera',
     'Kigali City Center', 'Remera', 300,
     '["Nyarugenge", "Kimironko Junction", "Remera"]'),

    ('Kigali - Nyabugogo',
     'Kigali City Center', 'Nyabugogo', 250,
     '["Kacyiru", "Kimisagara", "Nyabugogo"]'),

    ('Kigali - Kanombe',
     'Kigali City Center', 'Kanombe Airport', 500,
     '["Gikondo", "Kabuye", "Kanombe"]'),

    ('Kigali - Kimironko',
     'Kigali City Center', 'Kimironko Market', 300,
     '["Remera", "Kibagabaga", "Kimironko"]'),

    ('Kigali - Kicukiro',
     'Kigali City Center', 'Kicukiro', 200,
     '["Gikondo", "Niboye", "Kicukiro"]')
ON CONFLICT (name) DO NOTHING;


-- =============================================================================
-- 4. ERD RELATIONSHIP SUMMARY  (inline documentation)
-- =============================================================================
--
--  ┌──────────────────────────────────────────────────────────────────────┐
--  │                    Smart Bus Rwanda — ERD                            │
--  ├──────────────────────────────────────────────────────────────────────┤
--  │                                                                      │
--  │   users                                                              │
--  │   ─────                                                              │
--  │   PK  id          UUID                                               │
--  │       name        VARCHAR(100)                                       │
--  │       email       VARCHAR(150)  UNIQUE                               │
--  │       password    VARCHAR(255)                                       │
--  │       role        VARCHAR(20)   CHECK (user|driver|admin)            │
--  │       phone       VARCHAR(20)                                        │
--  │       is_active   BOOLEAN                                            │
--  │       created_at  TIMESTAMP                                          │
--  │       updated_at  TIMESTAMP                                          │
--  │            │                                                         │
--  │            │ 1                                                       │
--  │            │◄──────────────────────────────────────────────────┐    │
--  │            │                                                   │    │
--  │            │ 0..1  (driver_id)                                 │    │
--  │            ▼                                                   │    │
--  │   buses                                                        │    │
--  │   ─────                                                        │    │
--  │   PK  id            UUID                                       │    │
--  │       plate_number  VARCHAR(20)  UNIQUE                        │    │
--  │       name          VARCHAR(100)                               │    │
--  │       capacity      INTEGER                                    │    │
--  │   FK  driver_id     UUID → users(id)   SET NULL               │    │
--  │   FK  route_id      UUID → routes(id)  SET NULL               │    │
--  │       is_active     BOOLEAN                                    │    │
--  │       status        VARCHAR(20)  CHECK (idle|on_trip|offline)  │    │
--  │       created_at    TIMESTAMP                                  │    │
--  │       updated_at    TIMESTAMP                                  │    │
--  │            │                                                   │    │
--  │            │ 1                    1                            │    │
--  │            ├──────────────────────────────────────────────┐   │    │
--  │            │                                              │   │    │
--  │            │ 0..*  (bus_id)                               │   │    │
--  │            ▼                                              │   │    │
--  │   bus_locations                                           │   │    │
--  │   ─────────────                                           │   │    │
--  │   PK  id         UUID                                     │   │    │
--  │   FK  bus_id     UUID → buses(id)   CASCADE               │   │    │
--  │   FK  driver_id  UUID → users(id)   CASCADE               │   │    │
--  │       latitude   DECIMAL(10,8)                            │   │    │
--  │       longitude  DECIMAL(11,8)                            │   │    │
--  │       speed      DECIMAL(5,2)                             │   │    │
--  │       heading    DECIMAL(5,2)                             │   │    │
--  │       accuracy   DECIMAL(5,2)                             │   │    │
--  │       timestamp  TIMESTAMP                                │   │    │
--  │                                                           │   │    │
--  │            0..*  (bus_id)                                 │   │    │
--  │            ▼                                              │   │    │
--  │   trips                                                   │   │    │
--  │   ─────                                                   │   │    │
--  │   PK  id          UUID                                    │   │    │
--  │   FK  bus_id      UUID → buses(id)   CASCADE              │   │    │
--  │   FK  driver_id   UUID → users(id)   CASCADE  ────────────┘   │    │
--  │   FK  route_id    UUID → routes(id)  SET NULL                  │    │
--  │       status      VARCHAR(20)  CHECK (active|completed|        │    │
--  │                                       cancelled)               │    │
--  │       started_at  TIMESTAMP                                    │    │
--  │       ended_at    TIMESTAMP  (NULL while active)               │    │
--  │       created_at  TIMESTAMP                                    │    │
--  │                                                                │    │
--  │   routes                                                       │    │
--  │   ──────                                                       │    │
--  │   PK  id           UUID                                        │    │
--  │       name         VARCHAR(100)  UNIQUE  ──────────────────────┘    │
--  │       description  TEXT                                             │
--  │       origin       VARCHAR(150)                                     │
--  │       destination  VARCHAR(150)                                     │
--  │       stops        JSONB  (ordered array of stop names)             │
--  │       fare         DECIMAL(10,2)                                    │
--  │       is_active    BOOLEAN                                          │
--  │       created_at   TIMESTAMP                                        │
--  │       updated_at   TIMESTAMP                                        │
--  │                                                                     │
--  ├─────────────────────────────────────────────────────────────────────┤
--  │  CARDINALITIES                                                       │
--  │  users    ──< buses          (1 driver → 0..1 bus)                  │
--  │  routes   ──< buses          (1 route  → 0..* buses)                │
--  │  buses    ──< bus_locations  (1 bus    → 0..* location pings)       │
--  │  users    ──< bus_locations  (1 driver → 0..* location pings)       │
--  │  buses    ──< trips          (1 bus    → 0..* trips)                │
--  │  users    ──< trips          (1 driver → 0..* trips)                │
--  │  routes   ──< trips          (1 route  → 0..* trips, nullable)      │
--  └─────────────────────────────────────────────────────────────────────┘
