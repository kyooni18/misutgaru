/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Services for MkNote.preview.mun, merged into the native note's services.
// Fetching and URL handling follow MkUrlPreview.vue.
import { defineAsyncComponent } from 'vue';
import { url as localUrl } from '@@/js/config.js';
import { versatileLang } from '@@/js/intl-const.js';
import { maybeMakeRelative } from '@@/js/url.js';
import type { SummalyResult } from '@misskey-dev/summaly';
import type { NoteServiceContext } from '@/utility/note-native-services.js';
import * as os from '@/os.js';
import { deviceKind } from '@/utility/device-kind.js';
import { transformPlayerUrl } from '@/utility/url-preview.js';
import { store } from '@/store.js';
import { prefer } from '@/preferences.js';

const PLAYER_ALLOW = ['autoplay', 'clipboard-write', 'fullscreen', 'encrypted-media', 'picture-in-picture', 'web-share'];

export interface UrlPreviewTarget {
	/** In-app path for links to this server, otherwise the absolute URL. */
	readonly href: string;
	readonly self: boolean;
	/** The URL summaly is asked about (hash removed, YouTube Music rewritten). */
	readonly request: string;
	readonly host: string;
	readonly tweetId: string | null;
}

export interface UrlPreviewSummary {
	readonly title: string | null;
	readonly description: string | null;
	readonly thumbnail: string | null;
	readonly icon: string | null;
	readonly sitename: string | null;
	readonly sensitive: boolean;
	readonly player: { readonly url: string | null; readonly width: number | null; readonly height: number | null; readonly allow: string | null; readonly src: string | null };
	readonly raw: SummalyResult;
}

export interface NotePreviewServices {
	/** Null for URLs MkUrlPreview refuses (non-HTTP schemes). */
	urlPreviewTarget(url: string): UrlPreviewTarget | null;
	/** Resolves null when the server cannot preview the URL or the request is aborted. */
	fetchUrlPreview(request: string, signal: AbortSignal | undefined): Promise<UrlPreviewSummary | null>;
	urlPreviewOptions(): { showThumbnail: boolean; isMobile: boolean; darkMode: boolean };
	openUrlPreviewPlayer(summary: UrlPreviewSummary): void;
	/** Listens for the embedded tweet's height messages; returns the unsubscribe function. */
	watchTweetHeight(embedId: string, onHeight: (height: number) => void): () => void;
	/** A stable ref callback per URL reporting the preview's width to the latest listener. */
	urlPreviewWidth(url: string, onWidth: (width: number) => void): (el: HTMLElement | null) => void;
}

export function createNotePreviewServices(context: NoteServiceContext): NotePreviewServices {
	const widthListeners = new Map<string, (width: number) => void>();
	const widthRefs = new Map<string, (el: HTMLElement | null) => void>();

	return {
		urlPreviewTarget: url => {
			let requestUrl: URL;
			try {
				requestUrl = new URL(url, window.location.href);
			} catch {
				return null;
			}
			if (!['http:', 'https:'].includes(requestUrl.protocol)) return null;
			let tweetId: string | null = null;
			if (['twitter.com', 'mobile.twitter.com', 'x.com', 'mobile.x.com'].includes(requestUrl.hostname)) {
				tweetId = requestUrl.pathname.match(/^\/.+\/status(?:es)?\/(\d+)/)?.[1] ?? null;
			}
			if (requestUrl.hostname === 'music.youtube.com' && requestUrl.pathname.match('^/(?:watch|channel)')) {
				requestUrl.hostname = 'www.youtube.com';
			}
			requestUrl.hash = '';
			const href = maybeMakeRelative(url, localUrl);
			return { href, self: href !== url, request: requestUrl.href, host: requestUrl.host, tweetId };
		},
		fetchUrlPreview: async (request, signal) => {
			try {
				const res = await window.fetch(`/url?url=${encodeURIComponent(request)}&lang=${versatileLang}`, { signal });
				if (!res.ok) {
					if (_DEV_) console.warn(`[HTTP${res.status}] Failed to fetch url preview`);
					return null;
				}
				const info = await res.json() as SummalyResult | null;
				if (!info || info.url == null) return null;
				let src: string | null = null;
				const playerUrl = info.player.url;
				if (playerUrl != null && (playerUrl.startsWith('http://') || playerUrl.startsWith('https://'))) {
					try { src = transformPlayerUrl(playerUrl); } catch { src = null; }
				}
				return {
					title: info.title ?? null,
					description: info.description ?? null,
					thumbnail: info.thumbnail ?? null,
					icon: info.icon ?? null,
					sitename: info.sitename ?? null,
					sensitive: info.sensitive ?? false,
					player: {
						url: playerUrl ?? null,
						width: info.player.width ?? null,
						height: info.player.height ?? null,
						allow: info.player.allow == null ? 'autoplay;encrypted-media;fullscreen' : info.player.allow.filter(x => PLAYER_ALLOW.includes(x)).join(';'),
						src,
					},
					raw: info,
				};
			} catch {
				return null;
			}
		},
		urlPreviewOptions: () => ({
			showThumbnail: !prefer.s.dataSaver.urlPreviewThumbnail,
			isMobile: deviceKind === 'smartphone' || window.innerWidth <= 500,
			darkMode: store.s.darkMode,
		}),
		openUrlPreviewPlayer: summary => {
			const { dispose } = os.popup(defineAsyncComponent(() => import('@/components/MkYouTubePlayer.vue')), {
				urlOrSummalyResult: summary.raw,
			}, {
				closed: () => dispose(),
			});
		},
		watchTweetHeight: (embedId, onHeight) => {
			const listener = (message: MessageEvent) => {
				if (message.origin !== 'https://platform.twitter.com') return;
				const embed = message.data?.['twttr.embed'];
				if (embed?.method !== 'twttr.private.resize' || embed?.id !== embedId) return;
				const height = embed?.params[0]?.height;
				if (height) onHeight(height);
			};
			window.addEventListener('message', listener);
			return () => window.removeEventListener('message', listener);
		},
		urlPreviewWidth: (url, onWidth) => {
			widthListeners.set(url, onWidth);
			let callback = widthRefs.get(url);
			if (callback == null) {
				callback = context.attachment(el => {
					const observer = new ResizeObserver(entries => {
						const entry = entries[0];
						widthListeners.get(url)?.(Math.round(entry.contentBoxSize[0]?.inlineSize ?? entry.contentRect.width));
					});
					observer.observe(el);
					return () => observer.disconnect();
				});
				widthRefs.set(url, callback);
			}
			return callback;
		},
	};
}
