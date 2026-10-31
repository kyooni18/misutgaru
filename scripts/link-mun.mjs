/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { lstat, mkdir, readFile, realpath, symlink } from 'node:fs/promises';
import path from 'node:path';

// Run with node before pnpm install on a fresh checkout. Never replace an
// existing checkout/link or install/change anything inside the framework repo.
const root = path.resolve(import.meta.dirname, '..');
const link = path.join(root, 'packages/modules/Mun');
let existing;
try { existing = await lstat(link); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const target = path.resolve(process.env.MUN_ROOT ?? (existing ? link : path.join(root, '../Mun')));
for (const name of ['core', 'compiler', 'vite', 'web', 'animation', 'execution', 'progressive-blur']) {
	const pkg = JSON.parse(await readFile(path.join(target, 'packages', name, 'package.json'), 'utf8'));
	if (pkg.name !== `@mun-ui/${name}`) throw new Error(`Unsupported Mün package name: ${pkg.name}`);
}
if (existing) {
	if (await realpath(link) !== await realpath(target)) throw new Error(`Preserving existing Mün checkout at ${link}; resolve its location manually.`);
} else {
	await mkdir(path.dirname(link), { recursive: true });
	await symlink(path.relative(path.dirname(link), target), link, 'dir');
}
console.log(`Mün workspace ready: ${link}`);
