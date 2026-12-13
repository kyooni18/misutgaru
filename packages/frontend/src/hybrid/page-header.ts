/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { pageHeaderView } from '../components/global/MkPageHeader.mun';
import { defineMunIsland } from './mun-island.js';
import { stripServices } from './tabs.js';
import type { TabsInputs, TabsServices } from './tabs.js';
import type { HeaderAction } from './header-actions.js';
import type { UserOnlineIndicatorInputs } from './user-online-indicator.js';
import type { NoteSettings } from './note.js';
import type { identityServices } from '../utility/identity-services.js';
import type { MobileSection } from '../utility/mobile-section.js';
import type { entities } from 'misskey-js';

export type HeaderUser = Pick<entities.User, 'id' | 'host' | 'username' | 'name' | 'avatarUrl' | 'isCat' | 'emojis'> & { readonly avatarDecorations: Readonly<entities.User['avatarDecorations']> };

export interface FeedHeader {
	readonly name: string;
	readonly icon: string;
	readonly filters: readonly Readonly<{
		key: string;
		label: string;
		icon: string;
		enabled: boolean;
		disabled: boolean;
		toggle(): void;
	}>[];
}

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
	readonly mobile: boolean;
	readonly compact: boolean;
	readonly feed?: FeedHeader;
	readonly docked: boolean;
	readonly section: MobileSection;
	readonly indicated: boolean;
	readonly unread: boolean;
	readonly text: Readonly<Record<'timeline' | 'menu' | 'account' | 'notifications' | 'widgets' | 'unread' | 'filter', string>>;
	readonly tabs: TabsInputs;
	readonly actions: readonly HeaderAction[];
	readonly settings: NoteSettings;
}

export interface HeaderServices extends TabsServices {
	top(event: Event): void;
	account(event: PointerEvent): void;
	drawer(): void;
	section(section: MobileSection): void;
}
export type PageHeaderServices = HeaderServices & typeof identityServices;

export const pageHeader = defineMunIsland<PageHeaderInputs, PageHeaderServices>((inputs, { services }) =>
	pageHeaderView(inputs, { ...services, ...stripServices(services) }));
if (import.meta.hot) import.meta.hot.accept('../components/global/MkPageHeader.mun', module => {
	if (module) pageHeader.replaceRender((inputs, { services }) => module.pageHeaderView(inputs, { ...services, ...stripServices(services) }));
});
