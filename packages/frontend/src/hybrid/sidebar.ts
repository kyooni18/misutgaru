/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { sidebarBlurView, sidebarHeadView, sidebarNotificationEmptyView, sidebarSheetView } from '../ui/_common_/sidebar.mun';
import { defineMunIsland } from './mun-island.js';
import type { IslandContext } from './contracts.js';

export interface SidebarItem {
	readonly key: string;
	readonly title: string;
	readonly icon: string;
	readonly indicated?: boolean;
	readonly active?: boolean;
}
export interface SidebarOpenServices {
	open(key: string, anchor: HTMLElement): void;
}
export interface SidebarHeadInputs extends Record<string, unknown> {
	readonly account: { readonly name: string; readonly username: string; readonly avatarUrl: string | null };
	readonly host: string;
	readonly compact: boolean;
	readonly slots: readonly SidebarItem[];
	readonly homeActive: boolean;
	readonly text: { readonly account: string; readonly home: string; readonly search: string; readonly note: string; readonly slots: string };
}
export interface SidebarHeadServices extends SidebarOpenServices {
	accountMenu(anchor: HTMLElement): void;
	editSlots(anchor: HTMLElement): void;
	compose(anchor: HTMLElement): void;
	home(): void;
}
export interface SidebarNotificationEmptyInputs extends Record<string, unknown> {
	readonly text: string;
}
export interface SidebarNotificationEmptyServices {
	openNotifications(): void;
}
export interface SidebarSheetInputs extends Record<string, unknown> {
	readonly items: readonly SidebarItem[];
	readonly expanded: boolean;
	readonly animated: boolean;
	readonly text: { readonly more: string; readonly expand: string; readonly collapse: string };
}
export interface SidebarSheetServices extends SidebarOpenServices {
	toggle(): void;
}
export interface SidebarBlurInputs extends Record<string, unknown> {
	readonly kind: 'top' | 'bottom' | 'sheet' | 'veil' | 'backdrop';
	readonly amount?: number;
	readonly animated?: boolean;
}

// Per-mount dial state lives with the island context, not in module scope.
const locals = new WeakMap<object, Record<string, unknown>>();
const local = (context: IslandContext<unknown, unknown>) => {
	let value = locals.get(context);
	if (!value) {
		value = {};
		locals.set(context, value);
		context.signal.addEventListener('abort', () => (value!.dial as { dispose(): void } | undefined)?.dispose(), { once: true });
	}
	return value;
};

export const sidebarHead = defineMunIsland<SidebarHeadInputs, SidebarHeadServices>((inputs, context) => sidebarHeadView(inputs, context.services));
export const sidebarSheet = defineMunIsland<SidebarSheetInputs, SidebarSheetServices>((inputs, context) => sidebarSheetView(inputs, context.services, local(context as IslandContext<unknown, unknown>)));
export const sidebarNotificationEmpty = defineMunIsland<SidebarNotificationEmptyInputs, SidebarNotificationEmptyServices>((inputs, context) => sidebarNotificationEmptyView(inputs, context.services));
export const sidebarBlur = defineMunIsland<SidebarBlurInputs>(inputs => sidebarBlurView(inputs));

if (import.meta.hot) import.meta.hot.accept('../ui/_common_/sidebar.mun', module => {
	if (!module) return;
	sidebarHead.replaceRender((inputs, context) => module.sidebarHeadView(inputs, context.services));
	sidebarSheet.replaceRender((inputs, context) => module.sidebarSheetView(inputs, context.services, local(context as IslandContext<unknown, unknown>)));
	sidebarNotificationEmpty.replaceRender((inputs, context) => module.sidebarNotificationEmptyView(inputs, context.services));
	sidebarBlur.replaceRender(inputs => module.sidebarBlurView(inputs));
});
