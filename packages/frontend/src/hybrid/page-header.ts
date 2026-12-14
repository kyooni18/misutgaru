/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { pageHeaderView } from '../components/global/MkPageHeader.mun';
import { defineMunIsland } from './mun-island.js';
import { observeStrip, stripServices, navigate, scroll } from './tabs.js';
import type { TabsInputs, TabsServices } from './tabs.js';
import type { HeaderAction } from './header-actions.js';
import type { UserOnlineIndicatorInputs } from './user-online-indicator.js';
import type { NoteSettings } from './note.js';
import type { identityServices } from '../utility/identity-services.js';
import type { MobileSection } from '../utility/mobile-section.js';
import type { entities } from 'misskey-js';

export type HeaderUser = Pick<entities.User, 'id' | 'host' | 'username' | 'name' | 'avatarUrl' | 'isCat' | 'emojis'> & { readonly avatarDecorations: Readonly<entities.User['avatarDecorations']> };

export interface PageHeaderInputs extends Record<string, unknown> {
	readonly title: string;
	readonly subtitle?: string;
	readonly icon?: string | null;
	readonly avatar: HeaderUser | null;
	readonly user: HeaderUser | null;
	readonly account: HeaderUser | null;
	readonly status: UserOnlineIndicatorInputs;
	readonly blur: boolean;
	readonly hideTitle: boolean;
	readonly thin: boolean;
	readonly timeline: boolean;
	readonly mobile: boolean;
	readonly compact: boolean;
	readonly section: MobileSection;
	readonly text: Readonly<Record<'timeline' | 'account' | 'notifications' | 'widgets', string>>;
	readonly tabs: TabsInputs;
	/** A page-supplied second row, drawn inside the bar so the blur extends over it. */
	readonly sub: TabsInputs | null;
	readonly actions: readonly HeaderAction[];
	readonly settings: NoteSettings;
}

export interface HeaderServices extends TabsServices {
	top(event: Event): void;
	account(event: PointerEvent): void;
	section(section: MobileSection): void;
	selectSub(index: number, event: PointerEvent): void;
}
export type PageHeaderServices = HeaderServices & typeof identityServices;

// The second row needs its own scroll-into-view observer; the main strip's one tracks a single element.
const subObservers = new WeakMap<AbortSignal, ReturnType<typeof observeStrip>>();
function headerServices(services: PageHeaderServices, signal: AbortSignal) {
	let observe = subObservers.get(signal);
	if (!observe) {
		observe = observeStrip();
		subObservers.set(signal, observe);
	}
	return { ...services, ...stripServices(services, signal), sub: { ...services, select: services.selectSub, observe, navigate, scroll } };
}

export const pageHeader = defineMunIsland<PageHeaderInputs, PageHeaderServices>((inputs, { services, signal }) =>
	pageHeaderView(inputs, headerServices(services, signal)));
if (import.meta.hot) import.meta.hot.accept('../components/global/MkPageHeader.mun', module => {
	if (module) pageHeader.replaceRender((inputs, { services, signal }) => module.pageHeaderView(inputs, headerServices(services, signal)));
});
