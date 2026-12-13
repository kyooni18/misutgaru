/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { computed } from 'vue';
import * as Misskey from 'misskey-js';
import { acct, userPage } from '@@/js/user.js';
import { normalizeCustomEmojiName, isLocalCustomEmojiName, getCustomEmojiImagePath } from '@@/js/emoji-name.js';
import { char2fluentEmojiFilePath, char2twemojiFilePath } from '@@/js/emoji-base.js';
import { colorizeEmoji, getEmojiName } from '@@/js/emojilist.js';
import { customEmojisMap } from '@/custom-emojis.js';
import { makeEmojiMuteKey } from '@/utility/emoji-mute.js';
import type { NoteServices, NoteSettings } from '@/hybrid/note.js';
import { prefer } from '@/preferences.js';
import { getProxiedImageUrl, getStaticImageUrl } from '@/utility/media-proxy.js';

// Shared by native avatars and plain MFM display names in notes and headers.
export const identityServices: Pick<NoteServices,
	'avatarUrl' | 'decorationUrl' | 'customEmoji' | 'unicodeEmojiUrl' | 'emojiName' | 'colorizeEmoji' | 'acct' | 'userPage' | 'nyaize'
> = {
	avatarUrl: user => prefer.s.disableShowingAnimatedImages || prefer.s.dataSaver.avatar ? getStaticImageUrl(user.avatarUrl) : user.avatarUrl,
	decorationUrl: url => prefer.s.disableShowingAnimatedImages || prefer.s.dataSaver.avatar ? getStaticImageUrl(url) : url,
	customEmoji: (name, host, url, originalSize) => {
		const customEmojiName = normalizeCustomEmojiName(name);
		const isLocal = isLocalCustomEmojiName(customEmojiName, host);
		const rawUrl = url ?? (isLocal ? customEmojisMap.get(customEmojiName)?.url ?? null : getCustomEmojiImagePath(customEmojiName, host));
		const alt = `:${customEmojiName}:`;
		const muted = prefer.s.mutingEmojis.includes(makeEmojiMuteKey({ name, host }));
		if (rawUrl == null) return { src: null, alt, muted };
		const proxied = rawUrl.startsWith('/emoji/') || (originalSize && isLocal)
			? rawUrl
			: getProxiedImageUrl(rawUrl, originalSize ? undefined : 'emoji', false, true);
		return { src: prefer.s.disableShowingAnimatedImages ? getStaticImageUrl(proxied) : proxied, alt, muted };
	},
	unicodeEmojiUrl: char => (prefer.s.emojiStyle === 'twemoji' ? char2twemojiFilePath : char2fluentEmojiFilePath)(char),
	emojiName: char => getEmojiName(char),
	colorizeEmoji: char => colorizeEmoji(char),
	acct: user => acct(user),
	userPage: user => userPage(user),
	nyaize: text => Misskey.nyaize(text),
};

/** Preference snapshot shared by every native note; replaced when a value changes. */
export const noteSettings = computed<NoteSettings>(() => Object.freeze({
	animation: prefer.s.animation,
	blur: prefer.s.useBlurEffect,
	showActionsOnlyHover: prefer.s.showNoteActionsOnlyHover,
	skipRender: prefer.s.skipNoteRender,
	useStickyIcons: prefer.s.useStickyIcons,
	showReactionsCount: prefer.s.showReactionsCount,
	showClipButton: prefer.s.showClipButtonInNoteFooter,
	advancedMfm: prefer.s.advancedMfm,
	animatedMfm: prefer.s.animatedMfm,
	emojiStyle: prefer.s.emojiStyle,
	staticImages: prefer.s.disableShowingAnimatedImages,
	staticAvatars: prefer.s.disableShowingAnimatedImages || prefer.s.dataSaver.avatar,
	squareAvatars: prefer.s.squareAvatars,
	showAvatarDecorations: prefer.s.showAvatarDecorations,
	showSoftWordMutedWord: prefer.s.showSoftWordMutedWord,
	showCwMedia: prefer.s.showCwMedia,
	mutingEmojis: Object.freeze([...prefer.s.mutingEmojis]),
}));
