/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { cwButtonView } from '../components/MkCwButton.mun';
import { defineMunIsland } from './mun-island.js';

export interface CwButtonInputs extends Record<string, unknown> {
	readonly expanded: boolean;
	readonly action: string;
	readonly summary: string;
}

export const cwButton = defineMunIsland<CwButtonInputs>((inputs, context) => cwButtonView(inputs, () => context.emit('toggle')));

if (import.meta.hot) import.meta.hot.accept('../components/MkCwButton.mun', module => {
	if (!module) return;
	cwButton.replaceRender((inputs, context) => module.cwButtonView(inputs, () => context.emit('toggle')));
});
