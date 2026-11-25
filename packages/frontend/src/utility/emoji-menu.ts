/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Emoji context menus shared by the Vue emoji components and the native note.
import { normalizeCustomEmojiName, isLocalCustomEmojiName } from '@@/js/emoji-name.js';
import type { MenuItem } from '@/types/menu.js';
import * as os from '@/os.js';
import { misskeyApi, misskeyApiGet } from '@/utility/misskey-api.js';
import { copyToClipboard } from '@/utility/copy-to-clipboard.js';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import { makeEmojiMuteKey, mute as muteEmoji, unmute as unmuteEmoji, checkMuted } from '@/utility/emoji-mute.js';
import { addToEmojiPalette } from '@/utility/emoji-palette.js';

type React = ((reaction: string) => void) | null;

function confirmMute(key: string, title: string, muted: boolean) {
	os.confirm({
		type: 'question',
		title: muted ? i18n.tsx.unmuteX({ x: title }) : i18n.tsx.muteX({ x: title }),
	}).then(({ canceled }) => {
		if (canceled) return;
		if (muted) unmuteEmoji(key); else muteEmoji(key);
	});
}

function muteItem(key: string, title: string): MenuItem {
	const muted = checkMuted(key).value;
	return muted
		? { text: i18n.ts.emojiUnmute, icon: 'ti ti-mood-smile', action: () => confirmMute(key, title, true) }
		: { text: i18n.ts.emojiMute, icon: 'ti ti-mood-off', action: () => confirmMute(key, title, false) };
}

export function openCustomEmojiMenu(anchor: EventTarget | null, name: string, host: string | null | undefined, react: React) {
	const customEmojiName = normalizeCustomEmojiName(name);
	const isLocal = isLocalCustomEmojiName(customEmojiName, host);
	const key = makeEmojiMuteKey({ name, host });
	const menuItems: MenuItem[] = [{ type: 'label', text: `:${name}:` }];

	if (isLocal) {
		menuItems.push({ text: i18n.ts.copy, icon: 'ti ti-copy', action: () => { copyToClipboard(`:${name}:`); } });
	}
	if (react) {
		menuItems.push({ text: i18n.ts.doReaction, icon: 'ti ti-plus', action: () => { react(`:${name}:`); } });
	}
	if (isLocal) {
		menuItems.push({ type: 'divider' }, {
			text: i18n.ts.info,
			icon: 'ti ti-info-circle',
			action: async () => {
				const { dispose } = os.popup((await import('@/components/MkCustomEmojiDetailedDialog.vue')).default, {
					emoji: await misskeyApiGet('emoji', { name: customEmojiName }),
				}, {
					closed: () => dispose(),
				});
			},
		});
	}
	menuItems.push(muteItem(key, isLocal ? `:${customEmojiName}:` : key));
	if (isLocal) {
		menuItems.push({ text: i18n.ts.addToEmojiPalette, icon: 'ti ti-palette', action: () => { addToEmojiPalette(`:${name}:`); } });
	}
	if (($i?.isModerator ?? $i?.isAdmin) && isLocal) {
		menuItems.push({ type: 'divider' }, {
			text: i18n.ts.edit,
			icon: 'ti ti-pencil',
			action: async () => {
				const emoji = await misskeyApi('emoji', { name });
				const { dispose } = await os.popupAsyncWithDialog(import('@/pages/emoji-edit-dialog.vue').then(x => x.default), {
					emoji,
				}, {
					closed: () => dispose(),
				});
			},
		});
	}
	os.popupMenu(menuItems, anchor as HTMLElement | null);
}

export function openUnicodeEmojiMenu(anchor: EventTarget | null, emoji: string, react: React) {
	const menuItems: MenuItem[] = [
		{ type: 'label', text: emoji },
		{ text: i18n.ts.copy, icon: 'ti ti-copy', action: () => { copyToClipboard(emoji); } },
	];
	if (react) {
		menuItems.push({ text: i18n.ts.doReaction, icon: 'ti ti-plus', action: () => { react(emoji); } });
	}
	menuItems.push({ type: 'divider' }, muteItem(emoji, emoji), {
		text: i18n.ts.addToEmojiPalette,
		icon: 'ti ti-palette',
		action: () => { addToEmojiPalette(emoji); },
	});
	os.popupMenu(menuItems, anchor as HTMLElement | null);
}
