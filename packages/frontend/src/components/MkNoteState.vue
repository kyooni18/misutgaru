<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<!--
	A note's state without a view. The timeline renders every note natively in
	its own island; this component keeps one note's state, streaming capture,
	actions and shortcuts alive in Vue and hands the island its snapshot channel
	and services.
-->
<template>
<!-- renders nothing: an always-false branch leaves the same comment anchor -->
<template v-if="false"></template>
</template>

<script lang="ts" setup>
import { onBeforeUnmount, watch } from 'vue';
import * as Misskey from 'misskey-js';
import type { NoteEntry } from '@/hybrid/timeline.js';
import { useNoteIsland } from '@/composables/use-note-island.js';
import { createSnapshotChannel } from '@/hybrid/contracts.js';
import { makeHotkey } from '@/utility/hotkey.js';

const props = defineProps<{
	note: Misskey.entities.Note;
	/** null registers a hidden note; undefined unregisters. */
	register: (id: string, entry: NoteEntry | null | undefined) => void;
}>();

const { hidden, muted, inputs, services, keymap, rootEl, animationActive } = useNoteIsland({ note: props.note, withHardMute: true });

const channel = createSnapshotChannel(inputs.value);
watch(inputs, value => channel.publish(value), { flush: 'sync' });

// The native note root takes keyboard focus and the note's shortcuts.
const onKeydown = makeHotkey(keymap);
watch([rootEl, muted], ([el, value], _, onCleanup) => {
	if (el == null || value !== false) return;
	el.tabIndex = 0;
	el.addEventListener('keydown', onKeydown, { passive: false });
	onCleanup(() => {
		el.removeEventListener('keydown', onKeydown);
		el.removeAttribute('tabindex');
	});
}, { immediate: true });

watch(rootEl, el => { if (el) el.dataset.timelineNote = ''; }, { immediate: true });
watch([rootEl, animationActive], ([el, active]) => { el?.toggleAttribute('data-paused', !active); }, { immediate: true });

const id = props.note.id;
props.register(id, hidden ? null : Object.freeze({ id, inputs: channel, services }));
onBeforeUnmount(() => props.register(id, undefined));
</script>
