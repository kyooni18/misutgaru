/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { lightboxFileInfoView } from '../components/MkLightbox.item.fileinfo.mun';
import { defineMunIsland } from './mun-island.js';

export interface LightboxFileInfoInputs extends Record<string, unknown> {
	readonly filename: string | null;
	readonly description: string | null;
	readonly fileLabel: string;
	readonly descriptionLabel: string;
}

export const lightboxFileInfo = defineMunIsland<LightboxFileInfoInputs>(inputs => lightboxFileInfoView(inputs));

if (import.meta.hot) import.meta.hot.accept('../components/MkLightbox.item.fileinfo.mun', module => {
	if (!module) return;
	lightboxFileInfo.replaceRender(inputs => module.lightboxFileInfoView(inputs));
});
