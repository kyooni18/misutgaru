<!--
SPDX-FileCopyrightText: Misutgaru contributors
SPDX-License-Identifier: AGPL-3.0-only
-->
<template>
<main>
	<button id="vue-counter" @click="value++">Vue {{ value }}</button>
	<MunIsland v-if="visible" :load="load" :inputs="inputs" @event="onEvent" @error="onError"/>
	<output id="events">{{ events.join(',') }}</output>
</main>
</template>
<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue';
import MunIsland from '../../src/components/MunIsland.vue';
import type { IslandDefinition, IslandLoader } from '../../src/hybrid/contracts.js';
const value = ref(1);
const visible = ref(false);
const events = ref<string[]>([]);
const inputs = computed(() => Object.freeze({ value: value.value }));
const normal = () => import('./counter.mjs').then(module => module.counter);
const load = shallowRef<IslandLoader<{ value: number }>>(normal);
const onEvent = (name: string, payload: unknown) => events.value.push(`${name}:${payload ?? ''}`);
const onError = (error: unknown) => events.value.push(`error:${String(error)}`);
let release: ((definition: IslandDefinition<{ value: number }>) => void) | undefined;
Object.assign(window, {
	fixture: {
		show: () => { load.value = normal; visible.value = true; },
		hide: () => { visible.value = false; },
		delay: () => { load.value = () => new Promise(resolve => { release = resolve; }); visible.value = true; },
		release: async () => { release?.(await normal()); },
		fail: () => { load.value = () => Promise.reject(new Error('load failed')); visible.value = true; },
	},
});
</script>
