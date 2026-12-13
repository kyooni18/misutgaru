/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { switchHelpView, switchView } from '../components/MkSwitch.mun';
import { defineMunIsland } from './mun-island.js';

export interface SwitchInputs extends Record<string, unknown> {
	readonly id: string;
	readonly label?: string;
	readonly description?: string;
	readonly checked: boolean;
	readonly disabled: boolean;
	readonly state: string;
}

export const switchHelp = defineMunIsland<{ label: string }>(inputs => switchHelpView(inputs.label));
export const settingSwitch = defineMunIsland<SwitchInputs>((inputs, context) => switchView(inputs, () => context.emit('toggle')));
if (import.meta.hot) import.meta.hot.accept('../components/MkSwitch.mun', module => {
	if (!module) return;
	switchHelp.replaceRender(inputs => module.switchHelpView(inputs.label));
	settingSwitch.replaceRender((inputs, context) => module.switchView(inputs, () => context.emit('toggle')));
});
