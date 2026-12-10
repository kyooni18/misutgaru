/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { polkadotsView } from '../components/MkPolkadots.mun';
import { defineMunIsland } from './mun-island.js';

export interface PolkadotsInputs extends Record<string, unknown> {
	readonly accented: boolean;
	readonly reversed: boolean;
	readonly height: number;
}

export const polkadots = defineMunIsland<PolkadotsInputs>(inputs => polkadotsView(inputs));

if (import.meta.hot) import.meta.hot.accept('../components/MkPolkadots.mun', module => {
	if (!module) return;
	polkadots.replaceRender(inputs => module.polkadotsView(inputs));
});
