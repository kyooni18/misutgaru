#!/usr/bin/env bash
# SPDX-FileCopyrightText: Misutgaru contributors
# SPDX-License-Identifier: AGPL-3.0-only
set -Eeuo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

for cmd in container node rsync curl; do
	command -v "$cmd" >/dev/null || { echo "Missing required command: $cmd" >&2; exit 1; }
done
[[ -d packages/modules/Mun/packages/core ]] || { echo 'Mün checkout missing at packages/modules/Mun' >&2; exit 1; }
[[ -f .config/default.yml ]] || { echo 'Missing .config/default.yml' >&2; exit 1; }

# Keep both the build context and the persistent instance outside db/. The
# original Compose data is never mounted into or modified by this container.
data_dir="${MISUTGARU_APPLE_DATA_DIR:-$PWD/.apple-container-data}"
[[ "$data_dir" == /* ]] || { echo 'MISUTGARU_APPLE_DATA_DIR must be an absolute path' >&2; exit 1; }
case "$data_dir/" in "$PWD/db/"*) echo 'Apple data directory must not be inside db/' >&2; exit 1;; esac

container system status >/dev/null 2>&1 || container system start
# BuildKit runs independent stages in parallel; these resource limits permit
# parallel compilation without forcing a no-cache rebuild on every deploy.
cpus="${MISUTGARU_BUILD_CPUS:-$(sysctl -n hw.ncpu 2>/dev/null || echo 4)}"
build_dir="$(mktemp -d "${TMPDIR:-/tmp}/misutgaru-build.XXXXXXXX")"
dump_container=""
cleanup() {
	if [[ -n "$dump_container" ]]; then docker rm -f "$dump_container" >/dev/null 2>&1 || true; fi
	rm -rf "$build_dir"
}
trap cleanup EXIT
rsync -a --exclude='.git' --exclude='node_modules' --exclude='.pnpm-store' \
	--exclude='.config' --exclude='/db' --exclude='/redis' --exclude='/files' \
	--exclude='/.apple-container-data' --exclude='built' --exclude='built-test' \
	--exclude='target' --exclude='.playwright-cli' ./ "$build_dir/"
container build --cpus "$cpus" --memory "${MISUTGARU_BUILD_MEMORY:-8G}" \
	--target apple-single -t misutgaru-single:local "$build_dir"

if [[ ! -e "$data_dir" ]]; then
	# An offline snapshot is required; never copy a live PostgreSQL cluster.
	if [[ -d db/18/docker ]]; then
		command -v docker >/dev/null || { echo 'Docker is required to check that the original Compose instance is stopped' >&2; exit 1; }
		[[ -z $(docker compose ps --status running -q) ]] || { echo 'Stop the Compose instance before copying its data' >&2; exit 1; }
		[[ ! -e db/18/docker/postmaster.pid ]] || { echo 'Original PostgreSQL has a postmaster.pid; verify it is stopped before continuing' >&2; exit 1; }
		if ! docker image inspect misutgaru-postgres:18.6-brotli1.2.1 >/dev/null 2>&1; then
			echo 'Building the local PostgreSQL image needed to export the existing database...'
			docker build -f docker/postgres.Dockerfile -t misutgaru-postgres:18.6-brotli1.2.1 .
		fi
	fi
	umask 077
	stage="${data_dir}.initializing.$$"
	[[ ! -e "$stage" ]] || { echo "Staging directory already exists: $stage" >&2; exit 1; }
	mkdir -p "$stage"
	# On failure keep the staging directory for inspection, never overwrite data.
	if [[ -d db/18/docker ]]; then
		# The source uses Alpine/musl; restore a logical dump into Debian/glibc
		# instead of reusing indexes built against a different libc/collation.
		rsync -a --exclude=.DS_Store db/18/docker/ "$stage/postgres-source/"
		source_user=$(node --input-type=module -e 'import * as y from "js-yaml";import fs from "node:fs";console.log(y.load(fs.readFileSync(".config/default.yml","utf8")).db.user || "misskey")')
		dump_container="misutgaru-apple-dump-$$"
		docker run -d --name "$dump_container" --network none \
			-v "$stage/postgres-source:/var/lib/postgresql/18/docker" \
			misutgaru-postgres:18.6-brotli1.2.1 >/dev/null
		for ((i=0; i<60; i++)); do
			if docker exec "$dump_container" pg_isready -q -U "$source_user"; then break; fi
			sleep 1
		done
		docker exec "$dump_container" pg_isready -q -U "$source_user"
		docker exec "$dump_container" pg_dumpall -U "$source_user" > "$stage/restore.sql"
		docker rm -f "$dump_container" >/dev/null
		dump_container=""
		rm -rf "$stage/postgres-source"
	fi
	if [[ -d redis ]]; then rsync -a --exclude=.DS_Store redis/ "$stage/redis/"; fi
	if [[ -d files ]]; then rsync -a --exclude=.DS_Store files/ "$stage/files/"; fi
	APPLE_CONFIG_OUTPUT="$stage/default.yml" node --input-type=module -e '
		import * as yaml from "js-yaml"; import fs from "node:fs";
		const config = yaml.load(fs.readFileSync(".config/default.yml", "utf8"));
		config.db.host = "127.0.0.1"; config.redis.host = "127.0.0.1";
		for (const key of ["redisForPubsub", "redisForJobQueue", "redisForTimelines", "redisForReactions"]) {
			if (config[key]?.host === "redis") config[key].host = "127.0.0.1";
		}
		fs.writeFileSync(process.env.APPLE_CONFIG_OUTPUT, yaml.dump(config), {mode: 0o600});
	'
	mv "$stage" "$data_dir"
fi

[[ -f "$data_dir/default.yml" ]] || { echo "Missing $data_dir/default.yml; refusing to overwrite existing data" >&2; exit 1; }
pguser=$(APPLE_CONFIG="$data_dir/default.yml" node --input-type=module -e 'import * as y from "js-yaml"; import fs from "node:fs"; console.log(y.load(fs.readFileSync(process.env.APPLE_CONFIG,"utf8")).db.user || "misskey")')
pgdatabase=$(APPLE_CONFIG="$data_dir/default.yml" node --input-type=module -e 'import * as y from "js-yaml"; import fs from "node:fs"; console.log(y.load(fs.readFileSync(process.env.APPLE_CONFIG,"utf8")).db.db || "misskey")')
port=$(APPLE_CONFIG="$data_dir/default.yml" node --input-type=module -e 'import * as y from "js-yaml"; import fs from "node:fs"; console.log(y.load(fs.readFileSync(process.env.APPLE_CONFIG,"utf8")).port || 3000)')
env_args=()
if [[ -f .config/translation.env ]]; then env_args+=(--env-file "$PWD/.config/translation.env"); fi

if container list -a --format json | node -e 'let s="";process.stdin.on("data",x=>s+=x).on("end",()=>process.exit(JSON.parse(s).some(x=>x.id==="misutgaru" || x.configuration?.id==="misutgaru")?0:1))'; then
	container stop misutgaru || true
	container rm misutgaru
fi
pgvolume="${MISUTGARU_APPLE_PG_VOLUME:-misutgaru-pgdata}"
container volume list | awk 'NR>1{print $1}' | grep -qx "$pgvolume" || container volume create -s "${MISUTGARU_APPLE_PG_SIZE:-8G}" "$pgvolume"
container run -d --name misutgaru --cpus "${MISUTGARU_APPLE_CPUS:-6}" \
	--memory "${MISUTGARU_APPLE_MEMORY:-6G}" -p "$port:$port" -e "PGUSER=$pguser" -e "PGDATABASE=$pgdatabase" \
	"${env_args[@]}" -v "$data_dir:/data" -v "$pgvolume:/pgdata" misutgaru-single:local
for ((i=0; i<120; i++)); do
	if curl -fsS -o /dev/null --max-time 2 "http://127.0.0.1:$port/"; then
		echo "Misutgaru is serving on port $port (data: $data_dir)."
		exit 0
	fi
	sleep 2
done
echo 'Misutgaru did not become ready; recent logs:' >&2
container logs misutgaru | tail -100 >&2
exit 1
