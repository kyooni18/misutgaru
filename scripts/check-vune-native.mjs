#!/usr/bin/env node
/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Guard the Vue shell/native Mün boundary; this does not build or host Vune.
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const roots = process.argv.slice(2);
if (roots.length === 0) roots.push('packages/frontend/src');
const forbidden = /(?:@vune-ui\/|vune-ui|@mun-ui\/vue|@\/vune\/|createVuneComponent|\.vune\b)/;
const failures = [];
let scanned = 0;

async function scan(target) {
	const info = await stat(target);
	if (info.isDirectory()) {
		for (const entry of await readdir(target, { withFileTypes: true })) {
			if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
			await scan(path.join(target, entry.name));
		}
		return;
	}
	if (/\.vune(?:\.[cm]?[jt]sx?)?$/.test(target)) {
		failures.push(`${target}: legacy Vune source`);
	} else if (/\.(?:[cm]?[jt]sx?|vue|mun)$/.test(target)) {
		scanned++;
		if (forbidden.test(await readFile(target, 'utf8'))) failures.push(`${target}: legacy framework or Vue bridge reference`);
	}
}

for (const root of roots) await scan(root);
if (failures.length) {
	for (const failure of failures) console.error(failure);
	process.exitCode = 1;
} else {
	console.log(`Native frontend boundary OK (${scanned} source files scanned).`);
}
