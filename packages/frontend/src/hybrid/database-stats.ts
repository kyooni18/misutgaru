/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { databaseStatsView } from '../pages/admin/database.mun';
import { defineMunIsland } from './mun-island.js';

export interface DatabaseStatsInputs extends Record<string, unknown> {
	readonly rows: readonly { readonly name: string; readonly size: string; readonly count: string; readonly relativeSize: number }[];
}

export const databaseStats = defineMunIsland<DatabaseStatsInputs>(inputs => databaseStatsView(inputs));

if (import.meta.hot) import.meta.hot.accept('../pages/admin/database.mun', module => {
	if (!module) return;
	databaseStats.replaceRender(inputs => module.databaseStatsView(inputs));
});
