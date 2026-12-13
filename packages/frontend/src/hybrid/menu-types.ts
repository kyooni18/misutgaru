/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import type { Dispose, SnapshotSource } from './contracts.js';

// Renderer-neutral snapshots. Vue refs, component objects and user proxies stay
// in the application bridge; native menus only receive values and services.
export interface MenuEntry {
	readonly key: number;
	readonly type: string;
	readonly text?: string;
	readonly caption?: string | null;
	readonly icon?: string;
	readonly active?: boolean;
	readonly disabled?: boolean;
	readonly checked?: boolean;
	readonly danger?: boolean;
	readonly indicate?: boolean;
	readonly href?: string;
	readonly target?: string;
	readonly download?: string;
	readonly action?: (event: PointerEvent) => void;
	readonly toggle?: () => void;
	readonly children?: () => Promise<MenuFeed>;
	readonly drawerChildren?: (anchor: HTMLElement, onOpen: () => boolean) => Promise<void>;
	readonly avatar?: (element: HTMLElement | null) => void;
	readonly userName?: (element: HTMLElement | null) => void;
	readonly component?: (element: HTMLElement | null) => void;
	readonly navigate?: (event: PointerEvent) => void;
	readonly contextmenu?: (event: PointerEvent) => void;
}
export interface MenuFeed extends SnapshotSource<readonly MenuEntry[]> { dispose: Dispose; }
export interface MenuInputs extends Record<string, unknown> {
	readonly items: readonly MenuEntry[];
	/** Accessible name of the menu, for menus that stand for a place (the phone feed picker). */
	readonly label?: string;
	readonly asDrawer?: boolean;
	readonly presentation?: 'popup' | 'drawer' | 'floating' | 'dialog';
	readonly viewportBlur?: boolean;
	readonly align?: string;
	readonly width?: number;
	readonly maxHeight?: number;
	readonly big: boolean;
	readonly nested: boolean;
	readonly animated: boolean;
	readonly debugDisablePredictionCone?: boolean;
	readonly debugShowPredictionCone?: boolean;
}
export interface MenuHandle { close(actioned?: boolean): Promise<void>; }
export interface MenuServices {
	close(actioned: boolean): void;
	hide(): void;
	closing?(): void;
	ready(handle: MenuHandle): void;
	tooltip(text: string): (element: HTMLElement | null) => void;
	readonly onText: string;
	readonly offText: string;
}
