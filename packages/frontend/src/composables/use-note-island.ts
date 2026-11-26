/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// The state, actions and native-view services of one note. MkNote.vue hosts
// them in its own island; the timeline (MkNoteState.vue) hands them to the
// timeline's island, which renders every note natively.
import { inject, ref, shallowRef, provide, computed, toRaw, watch } from 'vue';
import * as Misskey from 'misskey-js';
import type { Ref, ShallowRef } from 'vue';
import type { Keymap } from '@/utility/hotkey.js';
import type { NoteInputs, NoteLive, NoteServices } from '@/hybrid/note.js';
import type { MkABehavior } from '@/components/global/MkA.vue';
import { useNote } from '@/composables/use-note.js';
import { prefer } from '@/preferences.js';
import { focusPrev, focusNext } from '@/utility/focus.js';
import { DI } from '@/di.js';
import * as os from '@/os.js';
import { createSnapshotChannel } from '@/hybrid/contracts.js';
import { createNoteServices, noteSettings } from '@/utility/note-native-services.js';
import { useRouter } from '@/router.js';
import { useAnimationActivity } from '@/composables/use-animation-activity.js';

export interface NoteIslandProps {
	note: Misskey.entities.Note;
	pinned?: boolean;
	mock?: boolean;
	withHardMute?: boolean;
}

export interface NoteIslandOptions {
	/**
	 * The note's root element. When omitted, the native view reports its own
	 * root through services.ref('root') (notes rendered inside another island).
	 */
	rootEl?: Ref<HTMLElement | null>;
	onReaction?: (emoji: string) => void;
	onRemoveReaction?: (emoji: string) => void;
}

export function useNoteIsland(props: NoteIslandProps, options: NoteIslandOptions = {}) {
	provide(DI.mock, props.mock ?? false);

	const inTimeline = inject<boolean>('inTimeline', false);
	const tl_withSensitive = inject<Ref<boolean>>('tl_withSensitive', ref(true));
	const inChannel = inject(DI.inChannel, null);
	const currentClip = inject<Ref<Misskey.entities.Clip> | null>('currentClip', null);
	const currentAntenna = inject<Ref<Misskey.entities.Antenna | null> | null>('currentAntenna', null);

	// The view reports the elements menus, pickers and tooltips anchor to.
	const ownRoot: ShallowRef<HTMLElement | null> | null = options.rootEl ? null : shallowRef(null);
	const rootEl = options.rootEl ?? ownRoot!;
	const menuButton = shallowRef<HTMLElement | null>(null);
	const renoteButton = shallowRef<HTMLElement | null>(null);
	const renoteTime = shallowRef<HTMLElement | null>(null);
	const reactButton = shallowRef<HTMLElement | null>(null);
	const clipButton = shallowRef<HTMLElement | null>(null);
	let openGallery: (() => void) | null = null;
	const animationActive = useAnimationActivity(rootEl, { rootMargin: '320px 0px' });
	// Only the view's animated parts read this, so scrolling a note in or out of
	// view never replaces the snapshot or re-renders the rest of the note.
	const motion = createSnapshotChannel(animationActive.value);
	watch(animationActive, value => motion.publish(value), { flush: 'sync' });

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

	const elementRefs = { root: ownRoot, menuButton, renoteButton, renoteTime, reactButton, clipButton } as const;
	const refCallbacks = new Map<string, (el: HTMLElement | null) => void>();
	const router = useRouter();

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
				options.onRemoveReaction?.(reaction);
			} else {
				options.onReaction?.(reaction);
				$appearNote.reactions[reaction] = 1;
				$appearNote.reactionCount++;
				$appearNote.myReaction = reaction;
			}
		});
	}

	function emitUpdReaction(emoji: string, delta: number) {
		if (delta < 0) {
			options.onRemoveReaction?.(emoji);
		} else if (delta > 0) {
			options.onReaction?.(emoji);
		}
	}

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

	// A fresh plain snapshot whenever anything the view shows changes. Note
	// entities are passed raw. Live reaction and poll counts travel on their own
	// channel so a streamed reaction re-renders only the reactions, footer and poll.
	const inputs = computed<NoteInputs>(() => Object.freeze({
		note: toRaw(note),
		appear: toRaw(appearNote),
		isRenote,
		pinned: props.pinned ?? false,
		mock: props.mock ?? false,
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

	return {
		hidden: hardMuted !== false || hideByPlugin,
		muted,
		inputs,
		services,
		keymap,
		rootEl,
		animationActive,
	};
}
