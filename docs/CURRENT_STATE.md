# Current project state

Checkpoint date: 2026-11-26. Misutgaru is based on official Misskey
`2026.11.1` (`f14aeee1bdb6a97e8f5d1ff3ecfb570cc5ad608c`), merged from
`2026.10.1` (`4840fa6d576128ba916ba69169258ca177d40faf`). The package
version is `2026.11.1+misutgaru`; see `UPSTREAM_BASE.json`.

## Frontend and runtime

Vue 3 remains the shell, router and owner of established application services.
Independent native Mün islands render components such as the note timeline;
Mün graphs are not rendered through Vue. See `FRONTEND_HYBRID.md` for the
local Mün snapshot and build procedure.

The fork retains request-scoped batching for entity and poll packing, batched
block/list operations, Redis generation guards and cross-process invalidation,
shared Redis connections, and single-process mode with explicit split-role and
clustered deployment paths. Provider-neutral fork contracts live in
`packages/misutgaru-core` where practical.

## Source and database baseline

The executable `generate-source-inventory.mjs --upstream` report against the
release tag indexed **3269** source files: **2435** identical, **317** modified,
and **517** added. The report counts the local ignored Mün build snapshot but
excludes separately checked-out nested repositories. It does not count removed
upstream paths; see `docs/source-map/INVENTORY.md` for the individual files.

The executable database invariant fingerprints **432** schema-bearing files,
the entity registry and DataSource schema options. The fork's aggregate is
`3979f1623d8c71c4d37228ef795a133bdcc90f8fb3ebfe18c9495737134bdb0a`.
Upstream changed the previously applied migration
`1746949539915-migrateSomeConfigFileSettingsToMeta.js`; the fork retains its
original bytes, checked by an exact hash-pair exception. Upstream's later
migration sets the current column defaults, and the new following-request-ID
migration has both `up` and `down`. The schema checker compares all other
sources to the official release snapshot.

## Validation boundary

The merge validation includes dependency installation, generated Misskey API
client types, frontend build and typecheck, backend typecheck, targeted follow,
entity, poll, push, batching and cache tests, migration up/down on disposable
PostgreSQL, the native boundary and SPDX checks, and repository integrity. On a
freshly migrated database, the TypeORM migration-clean check reports drift in
the legacy `__chart__test*` tables and indexes. A prior pass against a
test-synchronized database does not establish fresh-migration parity; this
drift needs investigation without editing already-applied migrations.

`pnpm verify:full` passed with disposable PostgreSQL, Redis and Meilisearch;
the backend suite reported 982 passed and two skipped tests. The native note
hover actions and federation with remote actors still merit manual
browser/interoperability checks.
