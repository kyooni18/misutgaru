/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { reloadSuggestionView } from '../ui/_common_/ReloadSuggestion.mun';
import { defineMunIsland } from './mun-island.js';

export interface ReloadSuggestionInputs extends Record<string, unknown> {
	readonly text: { readonly title: string; readonly reload: string; readonly skip: string };
}
export interface ReloadSuggestionServices {
	reload(): void;
	skip(): void;
}

export const reloadSuggestion = defineMunIsland<ReloadSuggestionInputs, ReloadSuggestionServices>((inputs, context) => reloadSuggestionView(inputs, context.services));

if (import.meta.hot) import.meta.hot.accept('../ui/_common_/ReloadSuggestion.mun', module => {
	if (!module) return;
	reloadSuggestion.replaceRender((inputs, context) => module.reloadSuggestionView(inputs, context.services));
});
