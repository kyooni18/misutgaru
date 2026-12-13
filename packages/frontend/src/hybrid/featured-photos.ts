/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { featuredPhotosView } from '../components/MkFeaturedPhotos.mun';
import { defineMunIsland } from './mun-island.js';

export interface FeaturedPhotosInputs extends Record<string, unknown> {
	readonly url: string | null;
	/** In-app animation preference; OS reduced motion is applied by the engine. */
	readonly animation: boolean;
}

export const featuredPhotos = defineMunIsland<FeaturedPhotosInputs>(inputs => featuredPhotosView(inputs));

if (import.meta.hot) import.meta.hot.accept('../components/MkFeaturedPhotos.mun', module => {
	if (!module) return;
	featuredPhotos.replaceRender(inputs => module.featuredPhotosView(inputs));
});
