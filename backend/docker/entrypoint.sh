#!/bin/sh
set -e

echo "applying database migrations"
bun dist/database/migrate.js

echo "starting api"
exec bun dist/main.js

