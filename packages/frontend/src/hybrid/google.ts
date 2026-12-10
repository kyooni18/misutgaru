/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { googleView } from '../components/MkGoogle.mun';
import { defineMunIsland } from './mun-island.js';

export interface GoogleInputs extends Record<string, unknown> {
	readonly q: string;
	readonly text: { readonly search: string };
}
export interface GoogleServices {
	search(query: string): void;
}

export const google = defineMunIsland<GoogleInputs, GoogleServices>((inputs, context) => googleView(inputs, context.services));

if (import.meta.hot) import.meta.hot.accept('../components/MkGoogle.mun', module => {
	if (!module) return;
	google.replaceRender((inputs, context) => module.googleView(inputs, context.services));
});
