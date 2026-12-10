/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { themePreviewingView } from '../ui/_common_/ThemePreviewing.mun';
import { defineMunIsland } from './mun-island.js';

export interface ThemePreviewingInputs extends Record<string, unknown> {
	readonly settingsPath: string;
	readonly text: { readonly title: string; readonly restore: string; readonly settings: string };
}
export interface ThemePreviewingServices {
	restore(): void;
	openSettings(): void;
}

export const themePreviewing = defineMunIsland<ThemePreviewingInputs, ThemePreviewingServices>((inputs, context) => themePreviewingView(inputs, context.services));

if (import.meta.hot) import.meta.hot.accept('../ui/_common_/ThemePreviewing.mun', module => {
	if (!module) return;
	themePreviewing.replaceRender((inputs, context) => module.themePreviewingView(inputs, context.services));
});
