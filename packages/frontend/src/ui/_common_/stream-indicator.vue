<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland v-if="hasDisconnected && prefer.s.serverDisconnectedBehavior === 'quiet'" :class="$style.root" :load="load" :inputs="inputs" :services="services" @error="report"/>
</template>

<script lang="ts" setup>
import { onUnmounted, ref } from 'vue';
import type { StreamIndicatorInputs, StreamIndicatorServices } from '@/hybrid/stream-indicator.js';
import MunIsland from '@/components/MunIsland.vue';
import { useStream } from '@/stream.js';
import { i18n } from '@/i18n.js';
import * as os from '@/os.js';
import { prefer } from '@/preferences.js';
import { store } from '@/store.js';

const zIndex = os.claimZIndex('high');

const hasDisconnected = ref(false);

const load = () => import('@/hybrid/stream-indicator.js').then(m => m.streamIndicator);
const report = (error: unknown) => console.error('Stream indicator island failed', error);

const inputs: StreamIndicatorInputs = Object.freeze({
	text: Object.freeze({ disconnected: i18n.ts.disconnectedFromServer, reload: i18n.ts.reload, doNothing: i18n.ts.doNothing }),
});

const services: StreamIndicatorServices = Object.freeze({
	dismiss: resetDisconnected,
	reload,
});

function onDisconnected() {
	hasDisconnected.value = true;
}

function resetDisconnected() {
	hasDisconnected.value = false;
}

function reload() {
	window.location.reload();
}

if (store.s.realtimeMode) {
	useStream().on('_disconnected_', onDisconnected);

	onUnmounted(() => {
		useStream().off('_disconnected_', onDisconnected);
	});
}
</script>

<style lang="scss" module>
.root {
	position: fixed;
	z-index: v-bind(zIndex);
	bottom: calc(var(--MI-minBottomSpacing) + var(--MI-margin));
	right: var(--MI-margin);
}
</style>
