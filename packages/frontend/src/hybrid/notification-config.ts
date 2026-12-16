/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { notificationConfigView } from '../pages/settings/notification-config.mun';
import { defineMunIsland } from './mun-island.js';

import type { NotificationConfig } from '../pages/settings/notifications.notification-config.vue';

interface Choice {
	readonly value: string;
	readonly label: string;
}

export interface NotificationConfigInputs extends Record<string, unknown> {
	readonly initialType: NotificationConfig['type'];
	readonly initialList: string;
	readonly types: readonly Choice[];
	readonly lists: readonly Choice[];
	readonly audience: string;
	readonly userList: string;
	readonly save: string;
}

export interface NotificationConfigServices {
	save(value: NotificationConfig): void;
}

export const notificationConfig = defineMunIsland<NotificationConfigInputs, NotificationConfigServices>(
	(inputs, context) => notificationConfigView(inputs, context.services),
);

if (import.meta.hot) import.meta.hot.accept('../pages/settings/notification-config.mun', module => {
	if (!module) return;
	notificationConfig.replaceRender((inputs, context) => module.notificationConfigView(inputs, context.services));
});
