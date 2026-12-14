/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { sheetControlsView } from '../components/MkWindow.header.mun';
import { defineMunIsland } from './mun-island.js';

export interface SheetControl {
	readonly key: string;
	readonly icon: string;
	readonly title: string;
	readonly highlighted?: boolean;
}
export interface SheetControlsInputs extends Record<string, unknown> {
	readonly buttons: readonly SheetControl[];
}
export interface SheetControlsServices {
	press(key: string): void;
}

export const sheetControls = defineMunIsland<SheetControlsInputs, SheetControlsServices>((inputs, context) => sheetControlsView(inputs, context.services));

if (import.meta.hot) import.meta.hot.accept('../components/MkWindow.header.mun', module => {
	if (!module) return;
	sheetControls.replaceRender((inputs, context) => module.sheetControlsView(inputs, context.services));
});
