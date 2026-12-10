/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { announcementsView } from '../ui/_common_/announcements.mun';
import { defineMunIsland } from './mun-island.js';

export interface AnnouncementBannerItem {
	readonly id: string;
	readonly icon: string;
	readonly title: string;
	readonly text: string;
}
export interface AnnouncementsInputs extends Record<string, unknown> {
	readonly items: readonly AnnouncementBannerItem[];
}
export interface AnnouncementsServices {
	navigate(path: string): void;
}

export const announcements = defineMunIsland<AnnouncementsInputs, AnnouncementsServices>((inputs, context) => announcementsView(inputs, context.services));

if (import.meta.hot) import.meta.hot.accept('../ui/_common_/announcements.mun', module => {
	if (!module) return;
	announcements.replaceRender((inputs, context) => module.announcementsView(inputs, context.services));
});
