/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Copies the Mün packages the frontend builds against from the local Mün
// checkout (default: ../Mun, override with MUN_DIR) into packages/modules/Mun.
// The copy is a plain snapshot of the working tree, so uncommitted Mün changes
// are included. It lives inside this repository so Docker / Apple container
// builds, whose context cannot reach ../Mun, receive the same sources.
//
// When the source checkout is absent (inside an image build) the existing
// snapshot is kept as-is.

import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, process.env.MUN_DIR ?? '../Mun');
const target = resolve(root, 'packages/modules/Mun');
const packages = ['animation', 'compiler', 'core', 'execution', 'progressive-blur', 'vite', 'web'];
const skipped = new Set(['node_modules', 'dist', '.git', '.DS_Store', '.turbo']);

if (!existsSync(resolve(source, 'packages/core/package.json'))) {
	if (existsSync(resolve(target, 'packages/core/package.json'))) {
		console.log(`sync-mun: no Mün checkout at ${source}; keeping existing snapshot`);
		process.exit(0);
	}
	console.error(`sync-mun: Mün checkout missing at ${source} (set MUN_DIR or clone https://github.com/kyooni18/Mun.git there)`);
	process.exit(1);
}

// An older setup symlinked packages/modules/Mun to the checkout itself; never
// write through such a link into the Mün repository.
if (lstatSync(target, { throwIfNoEntry: false })?.isSymbolicLink()) rmSync(target);

const manifests = () => packages.map(name => {
	const file = resolve(target, 'packages', name, 'package.json');
	return existsSync(file) ? readFileSync(file, 'utf8') : '';
}).join('\0');

const before = manifests();
for (const name of packages) {
	const to = resolve(target, 'packages', name);
	// Keep the package's node_modules (pnpm links) and dist; replace sources.
	if (existsSync(to)) {
		for (const entry of readdirSync(to)) {
			if (entry !== 'node_modules' && entry !== 'dist') rmSync(resolve(to, entry), { recursive: true, force: true });
		}
	}
	mkdirSync(to, { recursive: true });
	cpSync(resolve(source, 'packages', name), to, {
		recursive: true,
		filter: path => !skipped.has(basename(path)),
	});
}

let revision = 'unknown';
try {
	revision = execFileSync('git', ['-C', source, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
	if (execFileSync('git', ['-C', source, 'status', '--porcelain'], { encoding: 'utf8' }).trim()) revision += '-dirty';
} catch { /* not a git checkout */ }
writeFileSync(resolve(target, 'MUN_SOURCE'), `${revision}\n`);

console.log(`sync-mun: copied ${packages.length} Mün packages from ${source} (${revision})`);
if (before !== manifests()) console.log('sync-mun: Mün package manifests changed; run `pnpm install` before building');
