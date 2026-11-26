<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<!--
	The note itself is a native Mün island (MkNote.mun). This component keeps the
	note's state, streaming capture, actions and keyboard shortcuts, and passes the
	island an immutable snapshot plus stable services.
-->
<template>
<MunIsland
	v-if="!hidden"
	ref="island"
	v-hotkey="muted === false ? keymap : {}"
	:class="[$style.root, { [$style.animationPaused]: !animationActive }]"
	:tabindex="muted === false ? 0 : undefined"
	:load="loadNote"
	:inputs="inputs"
	:services="services"
	@error="onIslandError"
/>
<div v-else>
	<!--
		MkDateSeparatedList uses TransitionGroup which requires single element in the child elements
		so MkNote create empty div instead of no elements
	-->
</div>
</template>

<script lang="ts" setup>
import { computed, useTemplateRef } from 'vue';
import * as Misskey from 'misskey-js';
import MunIsland from '@/components/MunIsland.vue';
import { useNoteIsland } from '@/composables/use-note-island.js';

const props = withDefaults(defineProps<{
	note: Misskey.entities.Note;
	pinned?: boolean;
	mock?: boolean;
	withHardMute?: boolean;
}>(), {
	mock: false,
});

const emit = defineEmits<{
	(ev: 'reaction', emoji: string): void;
	(ev: 'removeReaction', emoji: string): void;
}>();

// The island host is the note's root: menus, focus and visibility use it.
const island = useTemplateRef<{ $el: HTMLElement }>('island');
const rootEl = computed<HTMLElement | null>(() => island.value?.$el ?? null);

const { hidden, muted, inputs, services, keymap, animationActive } = useNoteIsland(props, {
	rootEl,
	onReaction: emoji => emit('reaction', emoji),
	onRemoveReaction: emoji => emit('removeReaction', emoji),
});

const loadNote = () => import('@/hybrid/note.js').then(module => module.note);

function onIslandError(error: unknown) {
	console.error('Native note failed', error);
}
</script>

<style lang="scss" module>
// Everything inside the note is styled by Mün modifiers. Only the host's focus
// ring and the offscreen animation pause remain here.
.root {
	display: block;
	position: relative;

	&:focus-visible {
		outline: none;

		&::after {
			content: "";
			pointer-events: none;
			display: block;
			position: absolute;
			z-index: 10;
			inset: 0;
			margin: auto;
			width: calc(100% - 8px);
			height: calc(100% - 8px);
			border: dashed 2px var(--MI_THEME-focus);
			border-radius: var(--MI-radius);
			box-sizing: border-box;
		}
	}
}

.animationPaused,
.animationPaused * {
	animation-play-state: paused !important;
}
</style>
