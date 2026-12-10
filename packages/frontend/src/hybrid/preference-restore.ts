/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { preferenceRestoreView } from '../ui/_common_/PreferenceRestore.mun';
import { defineMunIsland } from './mun-island.js';

export interface PreferenceRestoreInputs extends Record<string, unknown> {
	readonly text: { readonly title: string; readonly restore: string; readonly skip: string };
}
export interface PreferenceRestoreServices {
	restore(): void;
	skip(): void;
}

export const preferenceRestore = defineMunIsland<PreferenceRestoreInputs, PreferenceRestoreServices>((inputs, context) => preferenceRestoreView(inputs, context.services));

if (import.meta.hot) import.meta.hot.accept('../ui/_common_/PreferenceRestore.mun', module => {
	if (!module) return;
	preferenceRestore.replaceRender((inputs, context) => module.preferenceRestoreView(inputs, context.services));
});
