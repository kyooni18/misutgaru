<!--
SPDX-FileCopyrightText: Misutgaru contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div :class="$style.panel">
	<div :class="$style.scroll">
		<div v-if="latest" :class="$style.preview">
			<div inert><MkNotification :notification="latest" :withTime="true" :full="false"/></div>
			<MunIsland :class="$style.open" :load="loadPreview" :inputs="preview" :services="services" @error="report"/>
		</div>
		<XWidgets/>
	</div>
	<template v-if="prefer.s.useBlurEffect">
		<MunIsland :class="[$style.edge, $style.top]" :load="loadBlur" :inputs="top" aria-hidden="true" @error="report"/>
		<MunIsland :class="[$style.edge, $style.bottom]" :load="loadBlur" :inputs="bottom" aria-hidden="true" @error="report"/>
	</template>
</div>
</template>

<script lang="ts" setup>
import { onMounted, onUnmounted, shallowRef } from 'vue';
import type { entities } from 'misskey-js';
import XWidgets from './widgets.vue';
import MunIsland from '@/components/MunIsland.vue';
import MkNotification from '@/components/MkNotification.vue';
import { prefer } from '@/preferences.js';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { useStream } from '@/stream.js';
import { mainRouter } from '@/router.js';

const emit = defineEmits<{ navigate: [] }>();
const latest = shallowRef<entities.Notification | null>(null);
const loadPreview = () => import('@/hybrid/sidebar.js').then(m => m.sidebarPreview);
const loadBlur = () => import('@/hybrid/sidebar.js').then(m => m.sidebarBlur);
const preview = Object.freeze({ label: i18n.ts.openNotifications });
const top = Object.freeze({ kind: 'top' as const });
const bottom = Object.freeze({ kind: 'bottom' as const });
const services = Object.freeze({
	open() {
		// A place like any sidebar destination (구름 turns it into a window).
		mainRouter.pushByPath('/my/notifications');
		emit('navigate');
	},
});
const report = (error: unknown) => console.error('Activity panel failed', error);

if ($i) {
	const connection = useStream().useChannel('main');
	connection.on('notification', notification => { latest.value = notification; });
	onUnmounted(() => connection.dispose());
	onMounted(async () => {
		const list = await misskeyApi('i/notifications', { limit: 1, markAsRead: false }).catch(() => []);
		// A stream delivery while the request was pending is newer.
		latest.value ??= list[0] ?? null;
	});
}
</script>

<style module lang="scss">
.panel {
	position: relative;
	height: 100%;
	min-height: 0;
}
.scroll {
	box-sizing: border-box;
	height: 100%;
	overflow: auto;
	overscroll-behavior: contain;
	padding: 18px 14px calc(24px + env(safe-area-inset-bottom));
	scroll-padding-block: 24px;
}
.preview {
	position: relative;
	margin-bottom: 14px;
	background: var(--MI_THEME-panel);
	border-radius: 20px;
	overflow: hidden;
}
.open, .edge {
	position: absolute;
	inset: 0;
}
.edge {
	height: 18px;
	pointer-events: none;
	@media (prefers-reduced-transparency: reduce) { display: none; }
}
.top { bottom: auto; }
.bottom { top: auto; }
</style>
