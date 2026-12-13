/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Application services for the native (Mün) note island, implemented with the
// shell's existing helpers. Created once per note in MkNote.vue's setup so
// navigation follows the note's router/window. Every ref callback is memoized
// by key so re-rendered native views keep a stable identity.
import { computed, defineAsyncComponent, ref } from 'vue';
import { toUnicode } from 'punycode.js';
import * as Misskey from 'misskey-js';
import * as mfm from 'mfm-js';
import { host as localHost, instanceName as localInstanceName, url as localUrl } from '@@/js/config.js';
import { acct, userPage } from '@@/js/user.js';
import { notePage } from '@@/js/note.js';
import { maybeMakeRelative, parseUrlForDisplay } from '@@/js/url.js';
import { formatRelativeTime } from '@@/js/relative-time.js';
import { dateTimeFormat } from '@@/js/intl-const.js';
import { normalizeCustomEmojiName, isLocalCustomEmojiName, getCustomEmojiImagePath } from '@@/js/emoji-name.js';
import { char2fluentEmojiFilePath, char2twemojiFilePath } from '@@/js/emoji-base.js';
import { colorizeEmoji, getEmojiName } from '@@/js/emojilist.js';
import { shouldCollapsed } from '@@/js/collapsed.js';
import type { NoteServices, NoteSettings } from '@/hybrid/note.js';
import type { Router } from '@/router.js';
import type { MkABehavior } from '@/components/global/MkA.vue';
import * as os from '@/os.js';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import { prefer } from '@/preferences.js';
import { instance as localInstance } from '@/instance.js';
import { customEmojisMap } from '@/custom-emojis.js';
import { getProxiedImageUrl, getProxiedImageUrlNullable, getStaticImageUrl } from '@/utility/media-proxy.js';
import { copyToClipboard } from '@/utility/copy-to-clipboard.js';
import { isEnabledUrlPreview } from '@/utility/url-preview.js';
import { getNoteSummary } from '@/utility/get-note-summary.js';
import { extractUrlFromMfm } from '@/utility/extract-url-from-mfm.js';
import { makeEmojiMuteKey } from '@/utility/emoji-mute.js';
import { openCustomEmojiMenu, openUnicodeEmojiMenu } from '@/utility/emoji-menu.js';
import { UserPreview } from '@/directives/user-preview.js';
import { attachTooltip } from '@/directives/tooltip.js';
import { isTouchUsing } from '@/utility/touch.js';
import number from '@/filters/number.js';
import { createNoteMediaServices } from '@/utility/note-native-media.js';
import { createNoteReactionServices } from '@/utility/note-native-reactions.js';
import { createNotePollServices } from '@/utility/note-native-poll.js';
import { createNotePreviewServices } from '@/utility/note-native-preview.js';

/** Preference snapshot shared by every native note; replaced when a value changes. */
export const noteSettings = computed<NoteSettings>(() => Object.freeze({
	animation: prefer.s.animation,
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

// The build's locale inliner rewrites only literal i18n.ts/tsx reads, so the
// strings the native note shows are listed here instead of handing it i18n.
// Keep this table in step with the keys the MkNote*.mun files read.
const noteStrings: NoteServices['i18n'] = {
	ts: {
		_ago: { invalid: i18n.ts._ago.invalid },
		_cw: { hide: i18n.ts._cw.hide, show: i18n.ts._cw.show },
		_poll: { closed: i18n.ts._poll.closed, showResult: i18n.ts._poll.showResult, vote: i18n.ts._poll.vote, voted: i18n.ts._poll.voted },
		_visibility: i18n.ts._visibility,
		audio: i18n.ts.audio,
		clickToShow: i18n.ts.clickToShow,
		close: i18n.ts.close,
		deletedNote: i18n.ts.deletedNote,
		details: i18n.ts.details,
		reply: i18n.ts.reply,
		renote: i18n.ts.renote,
		clip: i18n.ts.clip,
		like: i18n.ts.like,
		doReaction: i18n.ts.doReaction,
		disablePlayer: i18n.ts.disablePlayer,
		enablePlayer: i18n.ts.enablePlayer,
		expandTweet: i18n.ts.expandTweet,
		failedToPreviewUrl: i18n.ts.failedToPreviewUrl,
		hide: i18n.ts.hide,
		image: i18n.ts.image,
		loading: i18n.ts.loading,
		menu: i18n.ts.menu,
		more: i18n.ts.more,
		openInWindow: i18n.ts.openInWindow,
		pinnedNote: i18n.ts.pinnedNote,
		poll: i18n.ts.poll,
		private: i18n.ts.private,
		quote: i18n.ts.quote,
		searchByGoogle: i18n.ts.searchByGoogle,
		sensitive: i18n.ts.sensitive,
		showLess: i18n.ts.showLess,
		showMore: i18n.ts.showMore,
		translate: i18n.ts.translate,
		video: i18n.ts.video,
	},
	tsx: {
		_cw: { chars: i18n.tsx._cw.chars, files: i18n.tsx._cw.files },
		_poll: { totalVotes: i18n.tsx._poll.totalVotes, votesCount: i18n.tsx._poll.votesCount },
		renotedBy: i18n.tsx.renotedBy,
		translatedFrom: i18n.tsx.translatedFrom,
		userSaysSomething: i18n.tsx.userSaysSomething,
		userSaysSomethingAbout: i18n.tsx.userSaysSomethingAbout,
		userSaysSomethingSensitive: i18n.tsx.userSaysSomethingSensitive,
		withNFiles: i18n.tsx.withNFiles,
	},
};

const relativeTimeLocale = {
	ago: i18n.tsx._ago,
	timeIn: i18n.tsx._timeIn,
	justNow: i18n.ts._ago.justNow,
};

// One observer measures every native note.
const widthListeners = new WeakMap<Element, (width: number) => void>();
let widthObserver: ResizeObserver | null = null;

function observeWidth(el: HTMLElement, onWidth: (width: number) => void) {
	widthObserver ??= new ResizeObserver(entries => {
		for (const entry of entries) widthListeners.get(entry.target)?.(Math.round(entry.contentBoxSize[0]?.inlineSize ?? entry.contentRect.width));
	});
	widthListeners.set(el, onWidth);
	widthObserver.observe(el);
	return () => {
		widthListeners.delete(el);
		widthObserver?.unobserve(el);
	};
}

/**
 * A ref callback that attaches a behavior to every element it is given. One
 * memoized callback can serve several elements (a note's avatar and its name
 * link share a user preview), and a null call does not say which element left,
 * so elements are detached once they are no longer in the document.
 */
function attachment(attach: (el: HTMLElement) => () => void) {
	const attached = new Map<HTMLElement, () => void>();
	let sweeping = false;
	const sweep = () => {
		sweeping = false;
		for (const [el, detach] of attached) {
			if (!el.isConnected) {
				attached.delete(el);
				detach();
			}
		}
	};
	return (el: HTMLElement | null) => {
		if (el == null) {
			if (!sweeping) {
				sweeping = true;
				window.setTimeout(sweep, 0);
			}
			return;
		}
		if (!attached.has(el)) attached.set(el, attach(el));
	};
}

function memo<T>(): (key: string, create: () => T) => T {
	const cache = new Map<string, T>();
	return (key, create) => {
		let value = cache.get(key);
		if (value === undefined) {
			value = create();
			cache.set(key, value);
		}
		return value;
	};
}

function urlPreviewTooltip(el: HTMLElement, url: string) {
	let timer: number | null = null;
	let showing: ReturnType<typeof ref<boolean>> | null = null;
	const close = () => {
		if (timer != null) window.clearTimeout(timer);
		timer = null;
		if (showing) showing.value = false;
		showing = null;
	};
	const open = () => {
		close();
		timer = window.setTimeout(() => {
			if (!window.document.body.contains(el)) return;
			const state = ref(true);
			showing = state;
			const { dispose } = os.popup(defineAsyncComponent(() => import('@/components/MkUrlPreviewPopup.vue')), {
				showing: state,
				url,
				anchorElement: el,
			}, {
				closed: () => dispose(),
			});
		}, 300);
	};
	el.addEventListener('mouseover', open, { passive: true });
	el.addEventListener('mouseleave', close, { passive: true });
	el.addEventListener('click', close, { passive: true });
	return () => {
		el.removeEventListener('mouseover', open);
		el.removeEventListener('mouseleave', close);
		el.removeEventListener('click', close);
		close();
	};
}

export type NoteActionServices = Pick<NoteServices,
	'ref' | 'reply' | 'renote' | 'toggleReact' | 'reactViaMfmEmoji' | 'showMenu' | 'clip' | 'showRenoteMenu' | 'openThread' |
	'onPostClick' | 'onContextmenu' | 'setShowContent' | 'setCollapsed' | 'expandRenote' | 'unmute' | 'updateReaction' | 'registerGallery' | 'motion' | 'live'>;

export interface NoteServiceContext {
	router: Router;
	linkBehavior: MkABehavior;
	inWindow: boolean;
	actions: NoteActionServices;
	/** Memoizes a ref callback that attaches a behavior to one element at a time. */
	attachment: typeof attachment;
}

export function createNoteServices(options: Omit<NoteServiceContext, 'attachment'>): NoteServices {
	const { router, linkBehavior, inWindow, actions } = options;
	const context: NoteServiceContext = { ...options, attachment };
	const links = memo<ReturnType<NoteServices['link']>>();
	const previews = memo<(el: HTMLElement | null) => void>();
	const tooltips = memo<(el: HTMLElement | null) => void>();
	const urlPreviews = memo<(el: HTMLElement | null) => void>();

	function navigate(ev: MouseEvent, to: string) {
		if (ev.metaKey || ev.altKey || ev.ctrlKey) return;
		ev.preventDefault();
		ev.stopPropagation();
		if (linkBehavior === 'browser') {
			if (inWindow) window.open(to, '_blank', 'noopener');
			else window.location.href = to;
			return;
		}
		if (linkBehavior === 'window' || ev.shiftKey) {
			os.pageWindow(to);
			return;
		}
		router.pushByPath(to, null);
	}

	function linkMenu(ev: MouseEvent, to: string) {
		const selection = window.getSelection();
		if (selection && selection.toString() !== '') return;
		ev.preventDefault();
		ev.stopPropagation();
		os.contextMenu([{
			type: 'label',
			text: to,
		}, {
			icon: 'ti ti-app-window',
			text: i18n.ts.openInWindow,
			action: () => { os.pageWindow(to); },
		}, {
			icon: 'ti ti-player-eject',
			text: i18n.ts.showInPage,
			action: () => { router.pushByPath(to, 'forcePage'); },
		}, { type: 'divider' }, {
			icon: 'ti ti-external-link',
			text: i18n.ts.openInNewTab,
			action: () => { window.open(to, '_blank', 'noopener'); },
		}, {
			icon: 'ti ti-link',
			text: i18n.ts.copyLink,
			action: () => { copyToClipboard(`${localUrl}${to}`); },
		}], ev as PointerEvent);
	}

	return {
		...actions,
		...createNoteMediaServices(context),
		...createNoteReactionServices(context),
		...createNotePollServices(context),
		...createNotePreviewServices(context),
		i18n: noteStrings,
		localHost,
		me: $i ? { id: $i.id, username: $i.username } : null,
		link: to => links(to, () => ({
			href: to,
			onClick: (ev: MouseEvent) => navigate(ev, to),
			onContextmenu: (ev: MouseEvent) => linkMenu(ev, to),
		})),
		userPreview: user => previews(user, () => attachment(el => {
			if (isTouchUsing) return () => {};
			const preview = new UserPreview(el, user);
			return () => preview.detach();
		})),
		tooltip: text => tooltips(text, () => attachment(el => attachTooltip(el, text))),
		urlPreview: url => urlPreviews(url, () => attachment(el => isEnabledUrlPreview.value ? urlPreviewTooltip(el, url) : () => {})),
		urlPreviewEnabled: () => isEnabledUrlPreview.value,
		widthRef: (() => {
			let listener: (width: number) => void = () => {};
			// The measured element is the note's root; a note rendered inside
			// another island has no host element and reports it as its root.
			const root = actions.ref('root');
			const callback = attachment(el => {
				root(el);
				const stop = observeWidth(el, width => listener(width));
				return () => {
					stop();
					root(null);
				};
			});
			return (onWidth: (width: number) => void) => {
				listener = onWidth;
				return callback;
			};
		})(),
		formatNumber: value => number(value),
		relativeTime: (time, now) => formatRelativeTime((now - time) / 1000, relativeTimeLocale),
		absoluteTime: time => dateTimeFormat.format(time),
		avatarUrl: user => prefer.s.disableShowingAnimatedImages || prefer.s.dataSaver.avatar ? getStaticImageUrl(user.avatarUrl) : user.avatarUrl,
		decorationUrl: url => prefer.s.disableShowingAnimatedImages || prefer.s.dataSaver.avatar ? getStaticImageUrl(url) : url,
		mentionAvatarUrl: (username, host) => {
			const url = `/avatar/@${username}@${host}`;
			return prefer.s.disableShowingAnimatedImages || prefer.s.dataSaver.avatar ? getStaticImageUrl(url) : url;
		},
		staticImageUrl: url => getStaticImageUrl(url),
		proxiedImageUrl: (url, type) => getProxiedImageUrl(url, type),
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
		customEmojiMenu: (ev, name, host, reaction) => openCustomEmojiMenu(ev.currentTarget, name, host, reaction ? actions.reactViaMfmEmoji : null),
		unicodeEmojiMenu: (ev, emoji, reaction) => openUnicodeEmojiMenu(ev.currentTarget, emoji, reaction ? actions.reactViaMfmEmoji : null),
		mfmClick: () => {},
		search: query => {
			const sp = new URLSearchParams();
			sp.append('q', query);
			window.open(`https://www.google.com/search?${sp.toString()}`, '_blank', 'noopener');
		},
		instanceTicker: (host, instance) => {
			const favicon = host == null
				? localInstance.iconUrl == null ? '/favicon.ico' : getProxiedImageUrlNullable(localInstance.iconUrl)
				: getProxiedImageUrlNullable(instance?.faviconUrl ?? null);
			return {
				name: host == null ? localInstanceName : instance?.name ?? host,
				favicon,
				color: (host == null ? localInstance.themeColor : instance?.themeColor) ?? '#777777',
			};
		},
		urlInfo: url => {
			const href = maybeMakeRelative(url, localUrl);
			const self = href !== url;
			try {
				return { self, href, ...parseUrlForDisplay(url) };
			} catch {
				return { self, href, schema: '', hostname: url, port: '', pathname: '', query: '', hash: '' };
			}
		},
		acct: user => acct(user),
		userPage: user => userPage(user),
		notePage: note => notePage(note),
		nyaize: text => Misskey.nyaize(text),
		toUnicode: host => toUnicode(host),
		noteSummary: note => getNoteSummary(note),
		isLong: note => shouldCollapsed(note, note.text ? extractUrlFromMfm(mfm.parse(note.text)) : []),
	};
}
