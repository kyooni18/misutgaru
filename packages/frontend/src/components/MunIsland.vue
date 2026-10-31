<!--
SPDX-FileCopyrightText: Misutgaru contributors
SPDX-License-Identifier: AGPL-3.0-only
-->
<template>
<!-- No slots or Vue children: only Mün may manage this element's descendants. -->
<component :is="as ?? 'div'" ref="host" data-mun-island></component>
</template>

<script setup lang="ts" generic="P extends Record<string, unknown>, S = unknown">
import { onActivated, onBeforeUnmount, onDeactivated, onMounted, useTemplateRef, watch } from 'vue';
import { createSnapshotChannel } from '@/hybrid/contracts.js';
import type { Dispose, IslandLoader } from '@/hybrid/contracts.js';

const props = defineProps<{
	load: IslandLoader<P, S>;
	inputs: Readonly<P>;
	services?: S;
	as?: 'div' | 'span';
}>();
const emit = defineEmits<{
	event: [name: string, payload: unknown];
	error: [error: unknown];
	ready: [];
}>();
const host = useTemplateRef<HTMLElement>('host');
const channel = createSnapshotChannel<Readonly<P>>(props.inputs);
let active = false;
let generation = 0;
let abort: AbortController | undefined;
let dispose: Dispose | undefined;

function stop() {
	generation++;
	const controller = abort;
	abort = undefined;
	const cleanup = dispose;
	dispose = undefined;
	try { cleanup?.(); } catch (error) { emit('error', error); }
	finally { controller?.abort(); }
}

async function start() {
	stop();
	if (!active || !host.value) return;
	const ticket = generation;
	const controller = new AbortController();
	abort = controller;
	try {
		const definition = await props.load();
		if (ticket !== generation || controller.signal.aborted || !host.value) return;
		channel.publish(props.inputs);
		dispose = definition.mount(host.value, {
			inputs: channel,
			services: props.services as S,
			signal: controller.signal,
			emit: (name, payload) => {
				if (ticket === generation && !controller.signal.aborted) emit('event', name, payload);
			},
		});
		emit('ready');
	} catch (error) {
		if (ticket !== generation) return;
		stop();
		emit('error', error);
	}
}

// Inputs must be plain immutable snapshots. Replace a snapshot to notify Mün;
// never pass a Vue proxy or depend on a deep watch inside the boundary.
watch(() => props.inputs, value => channel.publish(value), { flush: 'sync' });
watch([() => props.load, () => props.services], () => { void start(); });
watch(() => props.as, () => { void start(); }, { flush: 'post' });
onMounted(() => { active = true; void start(); });
onBeforeUnmount(() => { active = false; stop(); });
onDeactivated(() => { active = false; stop(); });
onActivated(() => { if (!active) { active = true; void start(); } });
</script>
