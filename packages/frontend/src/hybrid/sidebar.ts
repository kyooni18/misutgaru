/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { sidebarView, sidebarBlurView, sidebarPreviewView } from '../ui/_common_/sidebar.mun';
import { defineMunIsland } from './mun-island.js';

export interface SidebarItem {
	readonly key: string;
	readonly title: string;
	readonly icon: string;
	/** Present for places: the item renders as a link to this path. Absent for actions. */
	readonly href?: string;
	readonly count?: string;
	readonly indicated?: boolean;
	readonly active?: boolean;
}
export interface SidebarInputs extends Record<string, unknown> {
	readonly account: Readonly<{ name: string; username: string; host: string; avatarUrl: string | null }> | null;
	readonly primary: readonly SidebarItem[];
	readonly slots: readonly SidebarItem[];
	readonly secondary: readonly SidebarItem[];
	readonly rail: boolean;
	readonly drawer: boolean;
	readonly widgetsVisible?: boolean;
	readonly blur: boolean;
	readonly homeActive: boolean;
	readonly text: Readonly<Record<'account' | 'home' | 'note' | 'navbar' | 'edit' | 'pinned' | 'widgets' | 'close' | 'unread' | 'skip', string>>;
}
export interface SidebarServices {
	/** Runs an action, or navigates to a place (`inWindow` opens it as a page window instead). */
	open(key: string, anchor: HTMLElement, inWindow?: boolean): void;
	accountMenu(anchor: HTMLElement): void;
	editSlots(anchor: HTMLElement): void;
	compose(): void;
	home(): void;
	widgets(): void;
	close(): void;
	/** Moves focus past the navigation into the page landmark. */
	skip(): void;
}
export interface SidebarBlurInputs extends Record<string, unknown> {
	readonly kind: 'top' | 'bottom' | 'backdrop' | 'sheet';
	readonly animated?: boolean;
}
export interface PreviewInputs extends Record<string, unknown> {
	readonly label: string;
}
export interface PreviewServices {
	open(): void;
}

export const sidebar = defineMunIsland<SidebarInputs, SidebarServices>((inputs, context) => sidebarView(inputs, context.services));
export const sidebarPreview = defineMunIsland<PreviewInputs, PreviewServices>((inputs, context) => sidebarPreviewView(inputs, context.services));
export const sidebarBlur = defineMunIsland<SidebarBlurInputs>(inputs => sidebarBlurView(inputs));

if (import.meta.hot) import.meta.hot.accept('../ui/_common_/sidebar.mun', module => {
	if (!module) return;
	sidebar.replaceRender((inputs, context) => module.sidebarView(inputs, context.services));
	sidebarPreview.replaceRender((inputs, context) => module.sidebarPreviewView(inputs, context.services));
	sidebarBlur.replaceRender(inputs => module.sidebarBlurView(inputs));
});
