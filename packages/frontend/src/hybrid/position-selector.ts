/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { positionSelectorView } from '../components/MkPositionSelector.mun';
import { defineMunIsland } from './mun-island.js';

export type PositionX = 'left' | 'center' | 'right';
export type PositionY = 'top' | 'center' | 'bottom';
export interface PositionSelectorInputs extends Record<string, unknown> {
	readonly x: string;
	readonly y: string;
	readonly text: { readonly label: string };
}
export interface PositionSelectorServices {
	select(x: PositionX, y: PositionY): void;
}

export const positionSelector = defineMunIsland<PositionSelectorInputs, PositionSelectorServices>((inputs, context) => positionSelectorView(inputs, context.services));

if (import.meta.hot) import.meta.hot.accept('../components/MkPositionSelector.mun', module => {
	if (!module) return;
	positionSelector.replaceRender((inputs, context) => module.positionSelectorView(inputs, context.services));
});
