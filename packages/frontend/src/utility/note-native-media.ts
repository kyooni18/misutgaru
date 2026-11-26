/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Services for MkNote.media.mun, merged into the native note's services.
// Preferences are read on demand from `prefer.s`; visibility, gallery and
// menus reuse the same helpers as MkMediaList.vue and its media components.
import { markRaw } from 'vue';
import { render as renderBlurhash } from 'buraha';
import { extractAvgColorFromBlurhash } from '@@/js/extract-avg-color-from-blurhash.js';
import type * as Misskey from 'misskey-js';
import type { Content } from '@/components/MkLightbox.types.js';
import type { NoteServiceContext } from '@/utility/note-native-services.js';
import * as os from '@/os.js';
import bytes from '@/filters/bytes.js';
import { prefer } from '@/preferences.js';
import { isPreviewable, getType } from '@/utility/lightbox.js';
import { getStaticImageUrl } from '@/utility/media-proxy.js';
import { getFileMenu } from '@/utility/get-file-menu.js';
import { canRevealFile, shouldHideFileByDefault } from '@/utility/sensitive-file.js';

type DriveFile = Misskey.entities.DriveFile;

export interface MediaPrefs {
	readonly gridInWideArea: boolean;
	readonly oneImageAppearance: string;
	readonly highlightSensitive: boolean;
	readonly placeholders: boolean;
	readonly dataSaver: boolean;
}

export interface GalleryRequest {
	/** Identifies one media list; its element and gallery opener are keyed by it. */
	readonly key: string;
	readonly files: readonly DriveFile[];
	readonly user: Misskey.entities.UserLite | null;
	readonly revealedIds: readonly string[];
}

export interface NoteMediaServices {
	mediaPrefs(): MediaPrefs;
	splitMedia(files: readonly DriveFile[]): { previewable: DriveFile[]; banners: DriveFile[] };
	hideByDefault(file: DriveFile, forceShow: boolean): boolean;
	canReveal(file: DriveFile): Promise<boolean>;
	mediaImageUrl(file: DriveFile): string;
	/** A data URL of the decoded blurhash, or null without one. */
	blurhashUrl(hash: string | null | undefined): string | null;
	blurhashColor(hash: string | null | undefined): string;
	formatBytes(size: number): string;
	fileMenu(ev: MouseEvent, file: DriveFile, setHidden: (hidden: boolean) => void, context: boolean): void;
	/** Stable ref callback for the media grid; reports its width to the latest listener. */
	mediaRef(key: string, onWidth: (width: number) => void): (el: HTMLElement | null) => void;
	/** Opens a file: a new tab with `imageNewTab`, the lightbox otherwise. */
	mediaClick(request: GalleryRequest, id: string): void;
	openGallery(request: GalleryRequest, id: string | null): void;
	/** Records the list's latest state for the 'o' shortcut. Call on every render. */
	updateGallery(request: GalleryRequest): void;
	/** Makes this list the note's 'o' gallery (the most recently appeared list wins). */
	claimGallery(key: string): void;
	releaseGallery(key: string): void;
}

const blurhashCache = new Map<string, string>();

function blurhashDataUrl(hash: string): string | null {
	let url = blurhashCache.get(hash);
	if (url !== undefined) return url;
	try {
		const canvas = window.document.createElement('canvas');
		canvas.width = 32;
		canvas.height = 32;
		renderBlurhash(hash, canvas);
		url = canvas.toDataURL();
	} catch {
		return null;
	}
	if (blurhashCache.size >= 500) blurhashCache.clear();
	blurhashCache.set(hash, url);
	return url;
}

let widthObserver: ResizeObserver | null = null;
const widthListeners = new WeakMap<Element, (width: number) => void>();

export function createNoteMediaServices(context: NoteServiceContext): NoteMediaServices {
	const lists = new Map<string, {
		element: HTMLElement | null;
		onWidth: (width: number) => void;
		ref: (el: HTMLElement | null) => void;
		request: GalleryRequest | null;
	}>();
	let galleryOwner: string | null = null;

	function list(key: string) {
		let entry = lists.get(key);
		if (entry) return entry;
		const created = {
			element: null as HTMLElement | null,
			onWidth: (() => {}) as (width: number) => void,
			request: null as GalleryRequest | null,
			ref: context.attachment(el => {
				created.element = el;
				widthObserver ??= new ResizeObserver(entries => {
					for (const observed of entries) widthListeners.get(observed.target)?.(Math.round(observed.contentBoxSize[0]?.inlineSize ?? observed.contentRect.width));
				});
				widthListeners.set(el, width => created.onWidth(width));
				widthObserver.observe(el);
				return () => {
					if (created.element === el) created.element = null;
					widthListeners.delete(el);
					widthObserver?.unobserve(el);
				};
			}),
		};
		entry = created;
		lists.set(key, entry);
		return entry;
	}

	function openGallery(request: GalleryRequest, id: string | null) {
		const previewable = request.files;
		const target = id ?? previewable.at(0)?.id;
		if (target == null) return;
		const root = lists.get(request.key)?.element ?? null;
		const sourceElement = (fileId: string) => {
			const found = root?.querySelector<HTMLElement>(`[data-marker="${CSS.escape(fileId)}"]`) ?? null;
			return found ? markRaw(found) : null;
		};
		const contents = previewable.map<Content>(media => ({
			id: media.id,
			type: getType(media.type),
			url: media.url,
			thumbnailUrl: media.thumbnailUrl,
			width: media.properties.width,
			height: media.properties.height,
			filename: media.name,
			file: media,
			sourceElement: sourceElement(media.id),
		}));
		const revealed = new Set(request.revealedIds);
		let dispose = () => {};
		void os.popupAsyncWithDialog(import('@/components/MkLightbox.vue').then(x => x.default), {
			defaultIndex: contents.findIndex(content => content.id === target),
			contents,
			initiallyRevealedContentIds: contents.filter(content => revealed.has(content.id)).map(content => content.id),
			user: request.user,
		}, {
			closed: () => dispose(),
		}).then(result => { dispose = result.dispose; });
	}

	const openOwned = () => {
		const request = galleryOwner != null ? lists.get(galleryOwner)?.request : null;
		if (request) openGallery(request, null);
	};

	return {
		mediaPrefs: () => ({
			gridInWideArea: prefer.s.showMediaListByGridInWideArea,
			oneImageAppearance: prefer.s.mediaListWithOneImageAppearance,
			highlightSensitive: prefer.s.highlightSensitiveMedia,
			placeholders: prefer.s.enableHighQualityImagePlaceholders,
			dataSaver: prefer.s.dataSaver.media,
		}),
		splitMedia: files => {
			const previewable: DriveFile[] = [];
			const banners: DriveFile[] = [];
			for (const file of files) (isPreviewable(file.type) ? previewable : banners).push(file);
			return { previewable, banners };
		},
		hideByDefault: (file, forceShow) => forceShow ? prefer.s.dataSaver.media : shouldHideFileByDefault(file),
		canReveal: file => canRevealFile(file),
		mediaImageUrl: file => prefer.s.loadRawImages
			? file.url
			: prefer.s.disableShowingAnimatedImages
				? getStaticImageUrl(file.url)
				: file.thumbnailUrl ?? file.url,
		blurhashUrl: hash => hash ? blurhashDataUrl(hash) : null,
		blurhashColor: hash => (hash != null ? extractAvgColorFromBlurhash(hash) : undefined) ?? '#888',
		formatBytes: size => bytes(size),
		fileMenu: (ev, file, setHidden, contextual) => {
			ev.preventDefault();
			ev.stopPropagation();
			const items = getFileMenu(file, setHidden);
			if (contextual) os.contextMenu(items, ev as PointerEvent);
			else os.popupMenu(items, ev.currentTarget ?? ev.target);
		},
		mediaRef: (key, onWidth) => {
			const entry = list(key);
			entry.onWidth = onWidth;
			return entry.ref;
		},
		mediaClick: (request, id) => {
			if (prefer.s.imageNewTab) {
				const file = request.files.find(f => f.id === id);
				if (file) window.open(file.url, '_blank');
				return;
			}
			openGallery(request, id);
		},
		openGallery,
		updateGallery: request => {
			list(request.key).request = request;
		},
		claimGallery: key => {
			if (galleryOwner === key) return;
			galleryOwner = key;
			context.actions.registerGallery(openOwned);
		},
		releaseGallery: key => {
			const entry = lists.get(key);
			if (entry) entry.request = null;
			if (galleryOwner !== key) return;
			galleryOwner = null;
			context.actions.registerGallery(null);
		},
	};
}
