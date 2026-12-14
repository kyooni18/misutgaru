/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { bottomNavView } from '../ui/_common_/bottom-nav.mun';
import { defineMunIsland } from './mun-island.js';

export type BottomNavKey = 'home' | 'search' | 'compose' | 'notifications' | 'more';
export interface BottomNavItem {
	readonly key: BottomNavKey;
	readonly title: string;
	readonly icon: string;
	readonly active?: boolean;
	readonly indicated?: boolean;
	readonly count?: string;
}
export interface BottomNavInputs extends Record<string, unknown> {
	readonly items: readonly BottomNavItem[];
	readonly label: string;
	readonly unread: string;
}
export interface BottomNavServices {
	select(key: BottomNavKey, anchor: HTMLElement): void;
}

export const bottomNav = defineMunIsland<BottomNavInputs, BottomNavServices>((inputs, context) => bottomNavView(inputs, context.services));

if (import.meta.hot) import.meta.hot.accept('../ui/_common_/bottom-nav.mun', module => {
	if (!module) return;
	bottomNav.replaceRender((inputs, context) => module.bottomNavView(inputs, context.services));
});
