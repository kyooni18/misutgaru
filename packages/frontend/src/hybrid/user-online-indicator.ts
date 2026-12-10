/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { userOnlineIndicatorView } from '../components/MkUserOnlineIndicator.mun';
import { defineMunIsland } from './mun-island.js';

export interface UserOnlineIndicatorInputs extends Record<string, unknown> {
	readonly status: 'online' | 'active' | 'offline' | 'unknown';
	readonly label: string;
}
export interface UserOnlineIndicatorServices {
	/** A stable ref callback per text that attaches the shell tooltip. */
	tooltip(text: string): (element: HTMLElement | null) => void;
}

export const userOnlineIndicator = defineMunIsland<UserOnlineIndicatorInputs, UserOnlineIndicatorServices>((inputs, context) => userOnlineIndicatorView(inputs, context.services));

if (import.meta.hot) import.meta.hot.accept('../components/MkUserOnlineIndicator.mun', module => {
	if (!module) return;
	userOnlineIndicator.replaceRender((inputs, context) => module.userOnlineIndicatorView(inputs, context.services));
});
