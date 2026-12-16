/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { instanceMuteView } from '../pages/settings/instance-mute.mun';
import { defineMunIsland } from './mun-island.js';

export interface InstanceMuteInputs extends Record<string, unknown> {
	readonly initial: string;
	readonly title: string;
	readonly heading: string;
	readonly description: string;
	readonly description2: string;
	readonly save: string;
}

export interface InstanceMuteServices {
	save(mutedInstances: string[]): Promise<boolean>;
}

export const instanceMute = defineMunIsland<InstanceMuteInputs, InstanceMuteServices>(
	(inputs, context) => instanceMuteView(inputs, context.services),
);

if (import.meta.hot) import.meta.hot.accept('../pages/settings/instance-mute.mun', module => {
	if (!module) return;
	instanceMute.replaceRender((inputs, context) => module.instanceMuteView(inputs, context.services));
});
