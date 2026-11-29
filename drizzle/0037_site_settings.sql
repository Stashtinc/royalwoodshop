-- Site-wide switches (one row per key). Applied with: npm run db:migrate -- 0037_site_settings.sql
CREATE TABLE IF NOT EXISTS site_settings (
  key varchar(60) PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
