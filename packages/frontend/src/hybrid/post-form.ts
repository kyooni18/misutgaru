/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { postFormEditorView, postFormView } from '../components/MkPostForm.mun';
import { defineMunIsland } from './mun-island.js';
import type * as Misskey from 'misskey-js';
import type { NoteServices, NoteSettings } from './note.js';

export type PostFormClasses = Readonly<Record<string, string>>;

export interface PostFormHeaderInputs extends Record<string, unknown> {
	readonly c: PostFormClasses;
	readonly t: Readonly<{ cancel: string; account: string; visibility: string; disableFederation: string; other: string }>;
	readonly fixed: boolean;
	readonly avatarUrl: string | null;
	readonly visibility: 'public' | 'home' | 'followers' | 'specified';
	readonly visibilityName: string;
	readonly channelName: string | null;
	readonly localOnly: boolean;
	readonly canPost: boolean;
	readonly posting: boolean;
	readonly posted: boolean;
	readonly submitText: string;
	readonly submitIcon: string;
}

export interface PostFormToolbarItem {
	readonly key: string;
	readonly text: string;
	readonly icon: string;
	readonly active?: boolean;
}

export interface PostFormFooterInputs extends Record<string, unknown> {
	readonly c: PostFormClasses;
	readonly left: readonly PostFormToolbarItem[];
	readonly right: readonly PostFormToolbarItem[];
}

export interface PostFormTargetsInputs extends Record<string, unknown> {
	readonly c: PostFormClasses;
	readonly t: Readonly<{ quoteAttached: string; cancel: string; recipient: string; remove: string; add: string }>;
	readonly quoted: boolean;
	/** Recipients of a specified-visibility note, or null for other visibilities. */
	readonly recipients: readonly Readonly<{ id: string; username: string; host: string | null }>[] | null;
}

export interface PostFormEditorInputs extends Record<string, unknown> {
	readonly c: PostFormClasses;
	readonly t: Readonly<{ annotation: string; hashtags: string; note: string; tooLong: string }>;
	readonly cw: string;
	readonly useCw: boolean;
	readonly cwRemaining: number | null;
	readonly cwOver: boolean;
	readonly text: string;
	readonly textRemaining: number | null;
	readonly textOver: boolean;
	readonly disabled: boolean;
	readonly readOnly: boolean;
	readonly placeholder: string;
	readonly channelColor: string | null;
	readonly withHashtags: boolean;
	readonly hashtags: string;
	readonly datalistId: string;
	readonly recentHashtags: readonly string[];
}

/** One reply/renote target, like MkNoteSimple. */
export interface PostFormTargetNote {
	readonly key: string;
	readonly note: Misskey.entities.Note | null;
	readonly showContent: boolean;
	/** The CW button's summary of hidden content. */
	readonly summary: string;
	/** Attachment and poll counts shown under the text. */
	readonly extra: string | null;
}

export interface PostFormUploaderItem {
	readonly id: string;
	readonly baseName: string;
	readonly extension: string | null;
	readonly type: string;
	readonly size: string;
	readonly thumbnail: string | null;
	/** Accessible name of the thumbnail button that opens the preview. */
	readonly openLabel: string;
	readonly isSensitive: boolean;
	readonly preprocessing: boolean;
	readonly uploading: boolean;
	readonly uploaded: boolean;
	readonly failed: boolean;
	/** CSS percentages for the progress bars. */
	readonly progress: string;
	readonly preprocessProgress: string;
}

export interface PostFormPollInputs {
	/** Prefix for the choice field ids their visible labels point at. */
	readonly idPrefix: string;
	readonly choices: readonly string[];
	readonly placeholders: readonly string[];
	readonly multiple: boolean;
	readonly expiration: 'infinite' | 'at' | 'after';
	readonly expirationOptions: readonly { label: string; value: string }[];
	readonly atDate: string;
	readonly atTime: string;
	readonly after: number;
	readonly unit: 'second' | 'minute' | 'hour' | 'day';
	readonly unitOptions: readonly { label: string; value: string }[];
}

export interface PostFormInputs extends Record<string, unknown> {
	readonly c: PostFormClasses;
	readonly t: Readonly<Record<string, string>>;
	readonly settings: NoteSettings;
	readonly header: Omit<PostFormHeaderInputs, 'c' | 't'>;
	readonly targets: Omit<PostFormTargetsInputs, 'c' | 't'> & { readonly notes: readonly PostFormTargetNote[] };
	readonly banners: Readonly<{
		howToUse: boolean;
		scheduled: Readonly<{ before: string; time: string; after: string }> | null;
		missingMention: boolean;
	}>;
	readonly editor: Omit<PostFormEditorInputs, 'c' | 't'>;
	readonly footer: Omit<PostFormFooterInputs, 'c'>;
	readonly files: readonly Readonly<{ id: string; name: string; label: string; comment: string | null; thumbnailUrl: string | null; icon: string; isSensitive: boolean }>[];
	readonly uploader: Readonly<{ tip: boolean; items: readonly PostFormUploaderItem[] }>;
	readonly poll: PostFormPollInputs | null;
	readonly preview: Readonly<{ user: Misskey.entities.User; text: string; cw: string | null; useCw: boolean; showContent: boolean; summary: string }> | null;
	/** The ledger line: a failed send with its reason, or a restored draft. */
	readonly ledger: PostFormLedger | null;
}

export type PostFormLedger =
	| Readonly<{ kind: 'failed'; reason: string; busy: boolean }>
	| Readonly<{ kind: 'restored' }>;

export interface PostFormServices {
	/** A stable ref callback per key: registers the element and attaches its tooltip/click animation. */
	slot(key: string, tooltip: string | null, clickAnime?: boolean): (element: HTMLElement | null) => void;
}

/** The whole form also renders MFM and avatars through the note services. */
export type PostFormFullServices = PostFormServices & NoteServices;

type Emit = (name: string, payload?: unknown) => void;

export const postForm = defineMunIsland<PostFormInputs, PostFormFullServices>((inputs, context) => postFormView(inputs, context.emit as Emit, context.services));
/** The editor alone, for the hybrid integration test. */
export const postFormEditor = defineMunIsland<PostFormEditorInputs, PostFormServices>((inputs, context) => postFormEditorView(inputs, context.emit as Emit, context.services));
if (import.meta.hot) import.meta.hot.accept('../components/MkPostForm.mun', module => {
	if (!module) return;
	postForm.replaceRender((inputs, context) => module.postFormView(inputs, context.emit as Emit, context.services));
	postFormEditor.replaceRender((inputs, context) => module.postFormEditorView(inputs, context.emit as Emit, context.services));
});
