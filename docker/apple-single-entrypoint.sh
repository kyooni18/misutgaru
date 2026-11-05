#!/usr/bin/env bash
# SPDX-FileCopyrightText: Misutgaru contributors
# SPDX-License-Identifier: AGPL-3.0-only
set -Eeuo pipefail

if [[ $(id -u) == 0 ]]; then
	# PostgreSQL lives on a dedicated ext4 volume at /pgdata: host bind mounts
	# reject the chmod 0700 that initdb requires.
	mkdir -p /pgdata/data /data/redis /data/files
	chown misskey:misskey /pgdata /pgdata/data
	chmod 700 /pgdata/data
	chown -R misskey:misskey /data/redis /data/files
	if [[ -f /data/default.yml ]]; then chown misskey:misskey /data/default.yml; fi
	if [[ -f /data/restore.sql ]]; then chown misskey:misskey /data/restore.sql; fi
	exec gosu misskey /bin/bash "$0" "$@"
fi

export PATH="/usr/lib/postgresql/18/bin:$PATH"
export PGHOST=127.0.0.1 PGPORT=5432 PGUSER="${PGUSER:-misskey}"
pgdata=/pgdata/data
if [[ ! -f /misskey/.config/default.yml ]]; then
	echo 'Mount a directory containing default.yml at /data' >&2
	exit 1
fi
restore=no
fresh=no
if [[ -f /data/restore.sql && ! -f /data/restore-complete ]]; then
	[[ ! -s "$pgdata/PG_VERSION" ]] || { echo 'Incomplete restore: inspect the data directory before retrying' >&2; exit 1; }
	restore=yes
fi
if [[ ! -s "$pgdata/PG_VERSION" ]]; then
	fresh=yes
	bootstrap_user="$PGUSER"
	if [[ "$restore" == yes ]]; then bootstrap_user=misutgaru_bootstrap; fi
	initdb -D "$pgdata" --username="$bootstrap_user" --auth-local=trust --auth-host=trust --encoding=UTF8
fi

pids=()
cleanup() {
	trap - EXIT TERM INT
	if ((${#pids[@]})); then
		kill -TERM "${pids[@]}" 2>/dev/null || true
		wait || true
	fi
}
trap cleanup EXIT
trap 'exit 0' TERM INT
postgres -D "$pgdata" -c listen_addresses=127.0.0.1 -c unix_socket_directories=/tmp &
pids+=("$!")
# Import an existing RDB before enabling AOF; starting with AOF enabled on a
# fresh AOF directory would create an empty log instead of loading dump.rdb.
appendonly=yes
if [[ ! -d /data/redis/appendonlydir && -f /data/redis/dump.rdb ]]; then appendonly=no; fi
redis-server --bind 127.0.0.1 --protected-mode yes --dir /data/redis --appendonly "$appendonly" &
pids+=("$!")
for ((i=0; i<60; i++)); do
	if pg_isready -q && redis-cli ping 2>/dev/null | grep -qx PONG; then break; fi
	for pid in "${pids[@]}"; do kill -0 "$pid" 2>/dev/null || { echo 'Database service exited during startup' >&2; exit 1; }; done
	sleep 1
done
pg_isready -q && redis-cli ping | grep -qx PONG || { echo 'Database services did not become ready' >&2; exit 1; }
if [[ "$appendonly" == no ]]; then redis-cli CONFIG SET appendonly yes | grep -qx OK; fi
if [[ "$restore" == yes ]]; then
	psql -X -v ON_ERROR_STOP=1 -U misutgaru_bootstrap -d postgres -f /data/restore.sql
	touch /data/restore-complete
fi
if [[ "$fresh" == yes && "$restore" == no ]]; then
	createdb "${PGDATABASE:-misskey}"
fi
cd /misskey
pnpm migrate
pnpm start &
pids+=("$!")
# Any service exiting takes down the container rather than leaving a broken instance running.
set +e
wait -n "${pids[@]}"
status=$?
set -e
echo "A service exited (status $status); stopping the container" >&2
exit 1
