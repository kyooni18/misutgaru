#!/usr/bin/env bash

set -Eeuo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

if [[ ${1:-} == --apple-container ]]; then
	shift
	if (($#)); then echo 'Usage: ./serve.sh [--apple-container]' >&2; exit 2; fi
	exec bash docker/serve-apple-container.sh
fi
if [[ ${1:-} == --local ]]; then
	shift
	exec bash docker/serve-local.sh "$@"
fi
if (($#)); then echo 'Usage: ./serve.sh [--apple-container | --local [--no-build|--frontend]]' >&2; exit 2; fi

# Snapshot the local Mün checkout (../Mun, or MUN_DIR) into packages/modules/Mun
# so the Compose build context carries the latest Mün sources.
node scripts/sync-mun.mjs

# Ask Compose which services are enabled so profiles from COMPOSE_PROFILES or
# .env also control whether the experimental recommendation image is built.
enabled_services="$(docker compose config --services)"
build_services=(web)
while IFS= read -r service; do
	if [[ "$service" == recommendation ]]; then
		build_services+=(recommendation)
	fi
done <<< "$enabled_services"

# Build the exact image tags used by Compose. The frontend bundle is generated
# inside the image; do not reuse a stale COPY/build layer.
docker compose build --no-cache "${build_services[@]}"

# Intentionally omit --volumes: db/ and redis/ are bind mounts and must survive
# the compose restart.
docker compose down --remove-orphans
docker compose up -d
docker system prune -a --force
