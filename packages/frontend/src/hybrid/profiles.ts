/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { profilesView } from '../pages/settings/profiles.mun';
import { defineMunIsland } from './mun-island.js';

export interface ProfilesInputs extends Record<string, unknown> {
	readonly names: readonly string[];
	readonly remove: string;
}

export interface ProfilesServices {
	remove(name: string): Promise<boolean>;
}

export const profiles = defineMunIsland<ProfilesInputs, ProfilesServices>(
	(inputs, context) => profilesView(inputs, context.services),
);

if (import.meta.hot) import.meta.hot.accept('../pages/settings/profiles.mun', module => {
	if (!module) return;
	profiles.replaceRender((inputs, context) => module.profilesView(inputs, context.services));
});
