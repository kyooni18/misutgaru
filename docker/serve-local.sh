#!/usr/bin/env bash
# SPDX-FileCopyrightText: Misutgaru contributors
# SPDX-License-Identifier: AGPL-3.0-only
#
# Serve Misskey as a host process instead of the web container. Only Postgres
# and Redis stay in Compose, so a change rebuilds incrementally in seconds
# instead of rebuilding the whole image.
#
#   ./serve.sh --local            build, migrate, start on the host
#   ./serve.sh --local --no-build restart without building
#   ./serve.sh --local --frontend rebuild only the frontend, then start

set -Eeuo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

mode=all
case ${1:-} in
	'') ;;
	--no-build) mode=none ;;
	--frontend) mode=frontend ;;
	*) echo 'Usage: ./serve.sh --local [--no-build|--frontend]' >&2; exit 2 ;;
esac

compose=(docker compose -f docker-compose.yml -f compose.local-services.yml)

# The host process takes over port 3000 from the container.
"${compose[@]}" stop web >/dev/null 2>&1 || true
"${compose[@]}" up -d --wait db redis

# Same settings as the container, pointed at the published loopback ports.
awk '
	/^[a-zA-Z]/ { section = $1 }
	section == "db:" && /^  host:/ { print "  host: 127.0.0.1"; next }
	section == "db:" && /^  port:/ { print "  port: 15432"; next }
	section == "redis:" && /^  host:/ { print "  host: 127.0.0.1"; next }
	section == "redis:" && /^  port:/ { print "  port: 16379"; next }
	{ print }
' .config/default.yml > .config/local-services.yml

case $mode in
	all)
		pnpm install --frozen-lockfile
		pnpm build
		;;
	frontend)
		pnpm mun:sync
		pnpm --filter frontend build
		;;
esac

export MISSKEY_CONFIG_YML=local-services.yml NODE_ENV=production
exec pnpm start --migrate
