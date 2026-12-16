/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { featureBannerView } from '../components/MkFeatureBanner.mun';
import { defineMunIsland } from './mun-island.js';

export interface FeatureBannerInputs extends Record<string, unknown> {
	readonly text: string;
	readonly icon: string;
	readonly color: string;
}

export const featureBanner = defineMunIsland<FeatureBannerInputs>(inputs => featureBannerView(inputs));

if (import.meta.hot) import.meta.hot.accept('../components/MkFeatureBanner.mun', module => {
	if (!module) return;
	featureBanner.replaceRender(inputs => module.featureBannerView(inputs));
});
