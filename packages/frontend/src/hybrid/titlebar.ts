/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { titlebarView } from '../ui/_common_/titlebar.mun';
import { defineMunIsland } from './mun-island.js';

export interface TitlebarInputs extends Record<string, unknown> {
	readonly iconUrl: string;
	readonly name: string;
	readonly canBack: boolean;
	readonly text: { readonly goBack: string };
}
export interface TitlebarServices {
	goBack(): void;
}

export const titlebar = defineMunIsland<TitlebarInputs, TitlebarServices>((inputs, context) => titlebarView(inputs, context.services));

if (import.meta.hot) import.meta.hot.accept('../ui/_common_/titlebar.mun', module => {
	if (!module) return;
	titlebar.replaceRender((inputs, context) => module.titlebarView(inputs, context.services));
});
