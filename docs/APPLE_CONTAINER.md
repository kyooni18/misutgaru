# Apple container: single-container deployment

This optional image runs Misutgaru, PostgreSQL 18 and Redis in one Apple container. It does not replace the Compose deployment. The recommendation service is not included. Apple container requires a compatible Apple silicon Mac and a running `container system`; see Apple's container documentation for host requirements and networking.

For an existing Compose installation, stop it first and run `./serve.sh --apple-container`. The script builds independent image stages in parallel, copies configuration and files, and migrates the stopped `db/` through a logical dump into a separate `.apple-container-data/` directory. It never mounts the original `db/` into the Apple container. Docker and the existing PostgreSQL image are needed for the initial dump. Subsequent runs reuse the Apple data directory. Set `MISUTGARU_APPLE_DATA_DIR` to an absolute path to use another location. Build resources can be set with `MISUTGARU_BUILD_CPUS` and `MISUTGARU_BUILD_MEMORY`.

The procedure below describes the manual setup for a fresh instance.

1. Copy the local Mün checkout (`../Mun`, or `MUN_DIR`) into `packages/modules/Mun` with `node scripts/sync-mun.mjs`, then build the optional target from the repository root:

   ```sh
   container system start
   container build --target apple-single -t misutgaru-single:local .
   ```

2. Create one persistent directory **outside the build context** and copy the example configuration into it:

   ```sh
   mkdir -p "$HOME/misutgaru-single"
   cp .config/docker_example.yml "$HOME/misutgaru-single/default.yml"
   ```

   Edit that `default.yml`. Set the public `url`, `port: 3000`, and these exact local service settings:

   ```yaml
   db:
     host: 127.0.0.1
     port: 5432
     db: misskey
     user: misskey
     pass: ''
   redis:
     host: 127.0.0.1
     port: 6379
   ```

   Preserve the other relevant settings from the example. PostgreSQL uses trust authentication on loopback inside the container; do not expose its port or run untrusted processes in this container. Protect the persistent directory on the host.

3. Start it (use absolute paths; Apple container mounts directories):

   ```sh
   container run -d --name misutgaru -p 3000:3000 \
     -v "$HOME/misutgaru-single:/data" misutgaru-single:local
   container logs misutgaru
   ```

The first start initializes the database and runs migrations before starting the app; subsequent starts reuse the configuration and the `postgres`, `redis`, and `files` subdirectories in the same persistent directory. The container exits if a service dies. Use `container stop misutgaru` for a graceful shutdown and retain the directory when replacing the container. Poll the HTTP endpoint or inspect logs for readiness; Apple container does not provide Docker health checks. Put a TLS reverse proxy in front of the published application port for a public instance.

Back up PostgreSQL with `pg_dump` and back up uploaded files and configuration separately; Redis contains persistent queue data as well. Stop the container or use a coordinated backup procedure for consistent snapshots. To migrate existing instances, use a logical PostgreSQL dump/restore and separately migrate files and Redis data; test restoration before switching. Do not point both deployments at the same data directory. When restoring a database with a different PostgreSQL superuser, set `PGUSER` on the container to that role.
