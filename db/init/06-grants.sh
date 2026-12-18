#!/bin/sh
set -e

for db in netflix ecommerce student_performance zomato; do
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$db" <<-EOSQL
    GRANT CONNECT ON DATABASE "$db" TO readonly_viewer;
    GRANT USAGE ON SCHEMA public TO readonly_viewer;
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO readonly_viewer;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO readonly_viewer;
EOSQL
done
