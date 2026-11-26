/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Services for MkNote.reactions.mun, merged into the native note's services.
// The logic follows MkReactionsViewer.vue and MkReactionsViewer.reaction.vue;
// the Mün view only renders what these return.
import { getUnicodeEmojiOrNull, isSupportedEmoji } from '@@/js/emojilist.js';
import { getEmojiNameFromReaction, isLocalCustomEmojiReaction, normalizeCustomEmojiName, getCustomEmojiImagePath } from '@@/js/emoji-name.js';
import { defineAsyncComponent, ref } from 'vue';
import type { Ref } from 'vue';
import type { NoteServiceContext } from '@/utility/note-native-services.js';
import type { MenuItem } from '@/types/menu.js';
import * as os from '@/os.js';
import { misskeyApi, misskeyApiGet } from '@/utility/misskey-api.js';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import * as sound from '@/utility/sound.js';
import { customEmojisMap } from '@/custom-emojis.js';
import { prefer } from '@/preferences.js';
import { noteEvents } from '@/composables/use-note-capture.js';
import { mute as muteEmoji, unmute as unmuteEmoji, checkMuted as isEmojiMuted } from '@/utility/emoji-mute.js';
import { addToEmojiPalette } from '@/utility/emoji-palette.js';
import { getProxiedImageUrl, getStaticImageUrl } from '@/utility/media-proxy.js';
import { haptic } from '@/utility/haptic.js';

export const MAX_REACTIONS = 16;

export interface ReactionIcon {
	/** Custom emoji image source; null for Unicode emoji. */
	readonly src: string | null;
	/** Shown when the custom image fails (MkCustomEmoji's fallbackToImage). */
	readonly fallback: string;
	readonly alt: string;
}

export interface NoteReactionServices {
	/** Visible reaction keys: kept order first, then new ones, my reaction last if cut off. */
	reactionOrder(reactions: Record<string, number>, myReaction: string | null): { keys: string[]; more: boolean };
	/** Whether the reaction was on the note when the viewer first rendered. */
	isInitialReaction(reaction: string): boolean;
	reactionIcon(reaction: string, emojiUrl: string | null): ReactionIcon;
	reactionCanToggle(reaction: string): boolean;
	reactionSize(): { size: 'small' | 'medium' | 'large'; limitWidth: boolean };
	toggleReaction(noteId: string, reaction: string, myReaction: string | null, mock: boolean): void;
	reactionMenu(ev: MouseEvent, reaction: string): void;
	/** Stable ref callback showing who reacted, like the reaction button's tooltip. */
	reactionDetails(noteId: string, reaction: string, mock: boolean): (el: HTMLElement | null) => void;
}

function canReact(reaction: string) {
	if (!$i) return false;
	return isLocalCustomEmojiReaction(reaction)
		? customEmojisMap.has(getEmojiNameFromReaction(reaction))
		: isSupportedEmoji(reaction);
}

/** The useTooltip composable for one element, outside a component. */
function hoverTooltip(el: HTMLElement, onShow: (showing: Ref<boolean>) => void, delay: number) {
	let hovering = false;
	let ignoreMouseover = false;
	let timer: number | null = null;
	let autoHide: number | null = null;
	let hide: (() => void) | null = null;
	const stop = () => {
		if (timer != null) window.clearTimeout(timer);
		if (autoHide != null) window.clearInterval(autoHide);
		timer = autoHide = null;
		hide?.();
		hide = null;
	};
	const reveal = () => {
		stop();
		if (!hovering || !window.document.body.contains(el)) return;
		const showing = ref(true);
		onShow(showing);
		hide = () => { showing.value = false; };
		autoHide = window.setInterval(() => {
			if (window.document.body.contains(el) || !hovering) return;
			hovering = false;
			stop();
		}, 1000);
	};
	const enter = () => {
		if (hovering || ignoreMouseover) return;
		hovering = true;
		timer = window.setTimeout(reveal, delay);
	};
	const leave = () => {
		if (!hovering) return;
		hovering = false;
		stop();
	};
	const touchstart = () => {
		ignoreMouseover = true;
		if (hovering) return;
		hovering = true;
		timer = window.setTimeout(reveal, delay);
	};
	el.addEventListener('mouseover', enter, { passive: true });
	el.addEventListener('mouseleave', leave, { passive: true });
	el.addEventListener('touchstart', touchstart, { passive: true });
	el.addEventListener('touchend', leave, { passive: true });
	el.addEventListener('click', stop, { passive: true });
	return () => {
		el.removeEventListener('mouseover', enter);
		el.removeEventListener('mouseleave', leave);
		el.removeEventListener('touchstart', touchstart);
		el.removeEventListener('touchend', leave);
		el.removeEventListener('click', stop);
		stop();
	};
}

export function createNoteReactionServices(context: NoteServiceContext): NoteReactionServices {
	let initial: Set<string> | null = null;
	let order: string[] = [];
	let lastInput: Record<string, number> | null = null;
	let lastMine: string | null = null;
	let lastResult = { keys: [] as string[], more: false };
	let counts: Record<string, number> = {};
	const details = new Map<string, (el: HTMLElement | null) => void>();

	function react(noteId: string, reaction: string, meId: string) {
		misskeyApi('notes/reactions/create', { noteId, reaction }).then(() => {
			const emoji = customEmojisMap.get(getEmojiNameFromReaction(reaction));
			if (emoji == null && getUnicodeEmojiOrNull(reaction) == null) return;
			noteEvents.emit(`reacted:${noteId}`, { userId: meId, reaction, emoji });
		});
	}

	return {
		reactionOrder: (reactions, myReaction) => {
			if (reactions === lastInput && myReaction === lastMine) return lastResult;
			lastInput = reactions;
			lastMine = myReaction;
			const all = { ...reactions };
			if (myReaction != null && !(myReaction in all)) all[myReaction] = 1;
			initial ??= new Set(Object.keys(all));
			counts = all;

			const kept = order.filter(key => key in all);
			let rest = Object.keys(all).filter(key => !kept.includes(key)).sort((a, b) => all[b] - all[a]);
			if (prefer.s.showAvailableReactionsFirstInNote) {
				rest = [...rest.filter(canReact), ...rest.filter(key => !canReact(key))];
			}
			const keys = [...kept, ...rest].slice(0, MAX_REACTIONS);
			if (myReaction != null && !keys.includes(myReaction)) keys.push(myReaction);
			order = keys;
			lastResult = { keys, more: Object.keys(all).length > MAX_REACTIONS };
			return lastResult;
		},
		isInitialReaction: reaction => initial?.has(reaction) ?? true,
		reactionIcon: (reaction, emojiUrl) => {
			if (reaction[0] !== ':') return { src: null, fallback: '', alt: reaction };
			const name = normalizeCustomEmojiName(reaction);
			const isLocal = !name.includes('@');
			const rawUrl = emojiUrl ?? (isLocal ? customEmojisMap.get(name)?.url ?? null : getCustomEmojiImagePath(name, null));
			const alt = `:${name}:`;
			if (rawUrl == null) return { src: null, fallback: '/client-assets/dummy.png', alt };
			const proxied = rawUrl.startsWith('/emoji/') ? `${rawUrl}?fallback=1` : getProxiedImageUrl(rawUrl, 'emoji', false, true);
			return { src: prefer.s.disableShowingAnimatedImages ? getStaticImageUrl(proxied) : proxied, fallback: '/client-assets/dummy.png', alt };
		},
		reactionCanToggle: reaction => {
			const emoji = isLocalCustomEmojiReaction(reaction) ? customEmojisMap.get(getEmojiNameFromReaction(reaction)) : getUnicodeEmojiOrNull(reaction);
			return $i != null && emoji != null;
		},
		reactionSize: () => ({ size: prefer.s.reactionsDisplaySize, limitWidth: prefer.s.limitWidthOfReaction }),
		toggleReaction: async (noteId, reaction, myReaction, mock) => {
			if ($i == null) return;
			const me = $i;
			if (myReaction) {
				const confirm = await os.confirm({
					type: 'warning',
					text: myReaction !== reaction ? i18n.ts.changeReactionConfirm : i18n.ts.cancelReactionConfirm,
				});
				if (confirm.canceled) return;
				if (myReaction !== reaction) {
					sound.playMisskeySfx('reaction');
					haptic();
				}
				if (mock) {
					context.actions.updateReaction(reaction, -1);
					return;
				}
				misskeyApi('notes/reactions/delete', { noteId }).then(() => {
					noteEvents.emit(`unreacted:${noteId}`, { userId: me.id, reaction: myReaction });
					if (myReaction !== reaction) react(noteId, reaction, me.id);
				});
			} else {
				if (prefer.s.confirmOnReact) {
					const confirm = await os.confirm({
						type: 'question',
						text: i18n.tsx.reactAreYouSure({ emoji: reaction.replace('@.', '') }),
					});
					if (confirm.canceled) return;
				}
				sound.playMisskeySfx('reaction');
				haptic();
				if (mock) {
					context.actions.updateReaction(reaction, 1);
					return;
				}
				react(noteId, reaction, me.id);
			}
		},
		reactionMenu: (ev, reaction) => {
			ev.preventDefault();
			ev.stopPropagation();
			const isLocal = isLocalCustomEmojiReaction(reaction);
			const name = getEmojiNameFromReaction(reaction);
			const title = isLocal ? `:${name}:` : reaction;
			const confirmThen = (text: string, then: () => void) => os.confirm({ type: 'question', title: text }).then(({ canceled }) => { if (!canceled) then(); });
			const items: MenuItem[] = [];
			if (isLocal) {
				items.push({
					text: i18n.ts.info,
					icon: 'ti ti-info-circle',
					action: async () => {
						const { dispose } = os.popup(defineAsyncComponent(() => import('@/components/MkCustomEmojiDetailedDialog.vue')), {
							emoji: await misskeyApiGet('emoji', { name }),
						}, {
							closed: () => dispose(),
						});
					},
				});
			}
			items.push(isEmojiMuted(reaction).value
				? { text: i18n.ts.emojiUnmute, icon: 'ti ti-mood-smile', action: () => { confirmThen(i18n.tsx.unmuteX({ x: title }), () => unmuteEmoji(reaction)); } }
				: { text: i18n.ts.emojiMute, icon: 'ti ti-mood-off', action: () => { confirmThen(i18n.tsx.muteX({ x: title }), () => muteEmoji(reaction)); } });
			if ($i != null && (isLocal ? customEmojisMap.get(name) : getUnicodeEmojiOrNull(reaction)) != null) {
				items.push({ text: i18n.ts.addToEmojiPalette, icon: 'ti ti-palette', action: () => { addToEmojiPalette(title); } });
			}
			os.popupMenu(items, ev.currentTarget as HTMLElement | null);
		},
		reactionDetails: (noteId, reaction, mock) => {
			const key = `${mock ? 'm' : ''}${reaction}`;
			let callback = details.get(key);
			if (callback == null) {
				callback = mock ? () => {} : context.attachment(el => hoverTooltip(el, async showing => {
					const reactions = await misskeyApi('notes/reactions', { noteId, type: reaction, limit: 10 });
					if (!window.document.body.contains(el)) return;
					const { dispose } = os.popup(defineAsyncComponent(() => import('@/components/MkReactionsViewer.details.vue')), {
						showing,
						reaction,
						users: reactions.map(x => x.user),
						count: counts[reaction] ?? 0,
						anchorElement: el,
					}, {
						closed: () => dispose(),
					});
				}, 100));
				details.set(key, callback);
			}
			return callback;
		},
	};
}
