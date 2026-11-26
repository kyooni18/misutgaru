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
	v-if="!hardMuted && !hideByPlugin"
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
import { inject, ref, shallowRef, useTemplateRef, provide, computed, toRaw, watch } from 'vue';
import * as Misskey from 'misskey-js';
import type { Ref } from 'vue';
import type { Keymap } from '@/utility/hotkey.js';
import type { NoteInputs, NoteLive, NoteServices } from '@/hybrid/note.js';
import type { MkABehavior } from '@/components/global/MkA.vue';
import { useNote } from '@/composables/use-note.js';
import { prefer } from '@/preferences.js';
import { i18n } from '@/i18n.js';
import { focusPrev, focusNext } from '@/utility/focus.js';
import { DI } from '@/di.js';
import * as os from '@/os.js';

import MunIsland from '@/components/MunIsland.vue';
import { createSnapshotChannel } from '@/hybrid/contracts.js';
import { createNoteServices, noteSettings } from '@/utility/note-native-services.js';
import { useRouter } from '@/router.js';
import { useAnimationActivity } from '@/composables/use-animation-activity.js';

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

provide(DI.mock, props.mock);

// 周辺コンテキストのインジェクト
const inTimeline = inject<boolean>('inTimeline', false);
const tl_withSensitive = inject<Ref<boolean>>('tl_withSensitive', ref(true));
const inChannel = inject(DI.inChannel, null);
const currentClip = inject<Ref<Misskey.entities.Clip> | null>('currentClip', null);
const currentAntenna = inject<Ref<Misskey.entities.Antenna | null> | null>('currentAntenna', null);

// The island reports the elements menus, pickers and tooltips anchor to.
const island = useTemplateRef<{ $el: HTMLElement }>('island');
const rootEl = computed<HTMLElement | null>(() => island.value?.$el ?? null);
const menuButton = shallowRef<HTMLElement | null>(null);
const renoteButton = shallowRef<HTMLElement | null>(null);
const renoteTime = shallowRef<HTMLElement | null>(null);
const reactButton = shallowRef<HTMLElement | null>(null);
const clipButton = shallowRef<HTMLElement | null>(null);
let openGallery: (() => void) | null = null;
const animationActive = useAnimationActivity(rootEl, { rootMargin: '320px 0px' });
// Only the island's animated Views read this, so scrolling a note in or out of
// view never replaces the snapshot or re-renders the rest of the note.
const motion = createSnapshotChannel(animationActive.value);
watch(animationActive, value => motion.publish(value), { flush: 'sync' });

// コンポーサブルの呼び出し
const {
	note,
	appearNote,
	$appearNote,
	hideByPlugin,
	isRenote,
	showContent,
	translating,
	translation,
	muted,
	hardMuted,
	collapsed,
	renoteCollapsed,
	parsed,
	urls,
	isLong,
	showTicker,
	canRenote,
	menuShowing,

	renote,
	reply,
	react,
	reactViaMfmEmoji,
	toggleReact,
	onContextmenu,
	showMenu,
	clip,
	showRenoteMenu,
	blur,
} = useNote(props, {
	rootEl,
	menuButton,
	renoteButton,
	renoteTime,
	reactButton,
	clipButton,
}, {
	inTimeline,
	tl_withSensitive,
	inChannel,
	currentClip,
	currentAntenna,
});

// provide
provide(DI.mfmEmojiReactCallback, reactViaMfmEmoji);

// Spreading the live reaction maps tracks their keys.
const liveSnapshot = computed<NoteLive>(() => Object.freeze({
	reactions: { ...$appearNote.reactions },
	reactionEmojis: { ...$appearNote.reactionEmojis },
	myReaction: $appearNote.myReaction ?? null,
	reactionCount: $appearNote.reactionCount,
	pollChoices: toRaw($appearNote.pollChoices),
}));
const live = createSnapshotChannel(liveSnapshot.value);
watch(liveSnapshot, value => live.publish(value), { flush: 'sync' });

// MkNote固有
const elementRefs = { root: null, menuButton, renoteButton, renoteTime, reactButton, clipButton } as const;
const refCallbacks = new Map<string, (el: HTMLElement | null) => void>();
const router = useRouter();

const services: NoteServices = createNoteServices({
	router,
	linkBehavior: inject<MkABehavior>('linkNavigationBehavior', null),
	inWindow: inject<boolean>('inWindow', false),
	actions: {
		ref: (name): ((el: HTMLElement | null) => void) => {
			let callback = refCallbacks.get(name);
			if (callback == null) {
				const target = elementRefs[name];
				callback = el => { if (target) target.value = el; };
				refCallbacks.set(name, callback);
			}
			return callback;
		},
		reply: () => { reply(); },
		renote: () => { renote(); },
		toggleReact: handleToggleReact,
		reactViaMfmEmoji: reaction => { reactViaMfmEmoji(reaction); },
		showMenu,
		clip: () => { clip(); },
		showRenoteMenu: () => { showRenoteMenu(); },
		openThread,
		onPostClick,
		onContextmenu: ev => onContextmenu(ev as PointerEvent),
		setShowContent: value => { showContent.value = value; },
		setCollapsed: value => { collapsed.value = value; },
		expandRenote: () => { renoteCollapsed.value = false; },
		unmute: () => { muted.value = false; },
		updateReaction: emitUpdReaction,
		registerGallery: open => { openGallery = open; },
		motion,
		live,
	},
});

function onIslandError(error: unknown) {
	console.error('Native note failed', error);
}

const loadNote = () => import('@/hybrid/note.js').then(module => module.note);

// A fresh plain snapshot whenever anything the view shows changes. Note
// entities are passed raw. Live reaction and poll counts travel on their own
// channel so a streamed reaction re-renders only the reactions, footer and poll.
const inputs = computed<NoteInputs>(() => Object.freeze({
	note: toRaw(note),
	appear: toRaw(appearNote),
	isRenote,
	pinned: props.pinned ?? false,
	mock: props.mock,
	inChannel: inChannel?.value ?? null,
	showContent: showContent.value,
	collapsed: collapsed.value,
	renoteCollapsed: renoteCollapsed.value,
	muted: muted.value,
	translating: translating.value,
	translation: toRaw(translation.value),
	parsed,
	urls,
	isLong,
	showTicker: !!showTicker,
	canRenote,
	settings: noteSettings.value,
}));

function onPostClick(ev: MouseEvent) {
	if (ev.defaultPrevented) return;
	if (menuShowing.value) return;
	if (!(ev.target instanceof Element)) return;
	const interactive = ev.target.closest('a, button, input, textarea, select, img, video, audio, canvas, [role="button"]');
	if (interactive != null && interactive !== ev.currentTarget) return;
	if (window.getSelection()?.toString()) return;

	openThread();
}

function openThread() {
	if (props.mock || menuShowing.value) return;

	os.threadWindow(appearNote);
}

function handleToggleReact() {
	toggleReact((reaction) => {
		if ($appearNote.myReaction === reaction) {
			emit('removeReaction', reaction);
		} else {
			emit('reaction', reaction);
			$appearNote.reactions[reaction] = 1;
			$appearNote.reactionCount++;
			$appearNote.myReaction = reaction;
		}
	});
}

function emitUpdReaction(emoji: string, delta: number) {
	if (delta < 0) {
		emit('removeReaction', emoji);
	} else if (delta > 0) {
		emit('reaction', emoji);
	}
}

// キーボードショートカットマップ
const keymap = {
	'r': () => {
		if (renoteCollapsed.value) return;
		reply();
	},
	'e|a|plus': () => {
		if (renoteCollapsed.value) return;
		react();
	},
	'q': () => {
		if (renoteCollapsed.value) return;
		renote();
	},
	'm': () => {
		if (renoteCollapsed.value) return;
		showMenu();
	},
	'c': () => {
		if (renoteCollapsed.value) return;
		if (!prefer.s.showClipButtonInNoteFooter) return;
		clip();
	},
	'o': () => {
		if (renoteCollapsed.value) return;
		openGallery?.();
	},
	'v|enter': () => {
		if (renoteCollapsed.value) {
			renoteCollapsed.value = false;
		} else if (appearNote.cw != null) {
			showContent.value = !showContent.value;
		} else if (isLong) {
			collapsed.value = !collapsed.value;
		}
	},
	'esc': {
		allowRepeat: true,
		callback: () => blur(),
	},
	'up|k|shift+tab': {
		allowRepeat: true,
		callback: () => focusPrev(rootEl.value),
	},
	'down|j|tab': {
		allowRepeat: true,
		callback: () => focusNext(rootEl.value),
	},
} as const satisfies Keymap;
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
