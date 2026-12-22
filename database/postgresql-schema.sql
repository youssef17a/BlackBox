-- BlackBox Studio — Esquema PostgreSQL para producción en Ubuntu Server
-- Requiere extensión btree_gist para impedir solapamientos concurrentes de barbero y silla.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE studio_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  name TEXT NOT NULL DEFAULT 'BlackBox Studio',
  tagline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  instagram TEXT NOT NULL DEFAULT '',
  logo_url TEXT NOT NULL DEFAULT '',
  hero_image_url TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'EUR',
  currency_symbol TEXT NOT NULL DEFAULT '€',
  slot_interval_minutes INTEGER NOT NULL DEFAULT 15,
  min_advance_minutes INTEGER NOT NULL DEFAULT 30,
  max_advance_days INTEGER NOT NULL DEFAULT 60,
  cancellation_policy TEXT NOT NULL DEFAULT '',
  timezone TEXT NOT NULL DEFAULT 'Europe/Madrid',
  schedule_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE chairs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE barbers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  specialty TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  chair_id UUID REFERENCES chairs(id) ON DELETE SET NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  use_custom_schedule BOOLEAN NOT NULL DEFAULT FALSE,
  schedule_json JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE service_barbers (
  service_id UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  barber_id UUID NOT NULL REFERENCES barbers(id) ON DELETE CASCADE,
  PRIMARY KEY (service_id, barber_id)
);

CREATE TABLE service_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  thumbnail_url TEXT NOT NULL,
  alt TEXT NOT NULL DEFAULT '',
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  label TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('studio', 'barber')),
  barber_id UUID REFERENCES barbers(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_date >= start_date)
);

CREATE TABLE admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'manager', 'barber')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  barber_id UUID REFERENCES barbers(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ
);

CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_clients_email ON clients (LOWER(email));
CREATE INDEX idx_clients_phone ON clients (phone);

CREATE TABLE appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  client_first_name TEXT NOT NULL,
  client_last_name TEXT NOT NULL,
  client_phone TEXT NOT NULL,
  client_email TEXT NOT NULL,
  service_id UUID REFERENCES services(id) ON DELETE SET NULL,
  -- Snapshot inmutable del servicio, precio y duración al reservar
  service_name_snapshot TEXT NOT NULL,
  service_description_snapshot TEXT NOT NULL DEFAULT '',
  service_price_cents_snapshot INTEGER NOT NULL,
  service_duration_minutes_snapshot INTEGER NOT NULL,
  service_image_url_snapshot TEXT NOT NULL DEFAULT '',
  service_category_snapshot TEXT NOT NULL DEFAULT '',
  barber_id UUID NOT NULL REFERENCES barbers(id) ON DELETE RESTRICT,
  barber_name TEXT NOT NULL,
  chair_id UUID NOT NULL REFERENCES chairs(id) ON DELETE RESTRICT,
  chair_name TEXT NOT NULL,
  booking_date DATE NOT NULL,
  start_minutes INTEGER NOT NULL CHECK (start_minutes >= 0 AND start_minutes < 1440),
  end_minutes INTEGER NOT NULL CHECK (end_minutes > start_minutes AND end_minutes <= 1440),
  status TEXT NOT NULL CHECK (status IN ('confirmed', 'pending', 'completed', 'cancelled', 'no_show')),
  notes TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL CHECK (source IN ('web', 'admin')) DEFAULT 'web',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by_name TEXT NOT NULL DEFAULT 'Cliente web',
  -- Garantía a nivel de motor PostgreSQL contra reservas duplicadas simultáneas
  CONSTRAINT no_overlapping_barber_slot
    EXCLUDE USING gist (
      barber_id WITH =,
      booking_date WITH =,
      int4range(start_minutes, end_minutes, '[)') WITH &&
    ) WHERE (status IN ('confirmed', 'pending', 'completed')),
  CONSTRAINT no_overlapping_chair_slot
    EXCLUDE USING gist (
      chair_id WITH =,
      booking_date WITH =,
      int4range(start_minutes, end_minutes, '[)') WITH &&
    ) WHERE (status IN ('confirmed', 'pending', 'completed'))
);

CREATE INDEX idx_appointments_date ON appointments (booking_date);
CREATE INDEX idx_appointments_client ON appointments (client_id);

CREATE TABLE smtp_config (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  host TEXT NOT NULL DEFAULT '',
  port INTEGER NOT NULL DEFAULT 587,
  security TEXT NOT NULL CHECK (security IN ('ssl', 'starttls', 'tls', 'none')) DEFAULT 'starttls',
  require_auth BOOLEAN NOT NULL DEFAULT TRUE,
  username TEXT NOT NULL DEFAULT '',
  password_encrypted TEXT NOT NULL DEFAULT '',
  from_email TEXT NOT NULL DEFAULT '',
  from_name TEXT NOT NULL DEFAULT 'BlackBox Studio',
  reply_to TEXT NOT NULL DEFAULT '',
  admin_notify_email TEXT NOT NULL DEFAULT '',
  error_notify_email TEXT NOT NULL DEFAULT '',
  notify_on_create BOOLEAN NOT NULL DEFAULT TRUE,
  notify_on_update BOOLEAN NOT NULL DEFAULT TRUE,
  notify_on_cancel BOOLEAN NOT NULL DEFAULT TRUE,
  notify_on_barber_change BOOLEAN NOT NULL DEFAULT TRUE,
  notify_on_reschedule BOOLEAN NOT NULL DEFAULT TRUE,
  last_test_at TIMESTAMPTZ,
  last_test_status TEXT,
  last_test_message TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE email_templates (
  key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL,
  heading TEXT NOT NULL,
  body_intro TEXT NOT NULL,
  footer_note TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor_name TEXT NOT NULL,
  actor_email TEXT NOT NULL DEFAULT '',
  actor_role TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL
);

CREATE INDEX idx_audit_logs_created_at ON audit_logs (created_at DESC);
