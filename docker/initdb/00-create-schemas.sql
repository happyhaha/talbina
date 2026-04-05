CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE SCHEMA IF NOT EXISTS storage;

-- GoTrue queries tables without schema prefix, so auth must be in search_path
ALTER ROLE postgres SET search_path TO public, auth, extensions;
