/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { dividerView } from '../components/MkDivider.mun';
import { defineMunIsland } from './mun-island.js';

export interface DividerInputs extends Record<string, unknown> {
	readonly style: Readonly<Record<string, string>>;
}

export const divider = defineMunIsland<DividerInputs>(inputs => dividerView(inputs));

if (import.meta.hot) import.meta.hot.accept('../components/MkDivider.mun', module => {
	if (!module) return;
	divider.replaceRender(inputs => module.dividerView(inputs));
});
