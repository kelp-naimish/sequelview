DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'readonly_viewer') THEN
    CREATE ROLE readonly_viewer WITH LOGIN PASSWORD 'readonly_viewer';
  END IF;
END
$$;