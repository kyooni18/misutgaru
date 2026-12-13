<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :load="load" :inputs="inputs" :services="services" @error="report"/>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import * as Misskey from 'misskey-js';
import type { UserOnlineIndicatorInputs, UserOnlineIndicatorServices } from '@/hybrid/user-online-indicator.js';
import MunIsland from '@/components/MunIsland.vue';
import { attachTooltip } from '@/directives/tooltip.js';
import { i18n } from '@/i18n.js';

const props = defineProps<{
	user: Misskey.entities.User;
}>();

const load = () => import('@/hybrid/user-online-indicator.js').then(m => m.userOnlineIndicator);
const report = (error: unknown) => console.error('Online indicator island failed', error);

const inputs = computed<UserOnlineIndicatorInputs>(() => {
	const status = props.user.onlineStatus ?? 'unknown';
	// Static i18n keys only: the build inlines locale strings per property access.
	const label = status === 'online' ? i18n.ts.online
		: status === 'active' ? i18n.ts.active
		: status === 'offline' ? i18n.ts.offline
		: i18n.ts.unknown;
	return Object.freeze({ status, label });
});

// One ref callback per text, so re-renders with the same label keep the tooltip.
const tooltipRefs = new Map<string, (element: HTMLElement | null) => void>();
const services: UserOnlineIndicatorServices = Object.freeze({
	tooltip(text: string) {
		let callback = tooltipRefs.get(text);
		if (!callback) {
			let cleanup: (() => void) | undefined;
			callback = element => { cleanup?.(); cleanup = element ? attachTooltip(element, text) : undefined; };
			tooltipRefs.set(text, callback);
		}
		return callback;
	},
});
</script>
