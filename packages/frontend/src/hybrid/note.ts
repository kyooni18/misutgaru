/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Lazy island entry for the native note view. The Vue host (MkNote.vue) keeps
// the note's state, streaming capture and actions; Mün renders every
// descendant of the note from the immutable snapshot below.
import { noteView } from '../components/MkNote.mun';
import { defineMunIsland } from './mun-island.js';
import type * as Misskey from 'misskey-js';
import type * as mfm from 'mfm-js';
import type { SnapshotSource } from './contracts.js';
import type { NoteMediaServices } from '../utility/note-native-media.js';
import type { NoteReactionServices } from '../utility/note-native-reactions.js';
import type { NotePollServices } from '../utility/note-native-poll.js';
import type { NotePreviewServices } from '../utility/note-native-preview.js';

export type NoteMuted = false | 'sensitiveMute' | Array<string | string[]>;

/** Preference values the native view reads. Shared by every note. */
export interface NoteSettings {
	readonly blur: boolean;
	readonly animation: boolean;
	readonly showActionsOnlyHover: boolean;
	readonly skipRender: boolean;
	readonly useStickyIcons: boolean;
	readonly showReactionsCount: boolean;
	readonly showClipButton: boolean;
	readonly advancedMfm: boolean;
	readonly animatedMfm: boolean;
	readonly emojiStyle: string;
	readonly staticImages: boolean;
	readonly staticAvatars: boolean;
	readonly squareAvatars: boolean;
	readonly showAvatarDecorations: boolean;
	readonly showSoftWordMutedWord: boolean;
	readonly showCwMedia: boolean;
	readonly mutingEmojis: readonly string[];
}

/** Reactive parts of the appear note that streaming updates replace. */
export interface NoteLive {
	readonly reactions: Record<string, number>;
	readonly reactionEmojis: Record<string, string>;
	readonly myReaction: string | null;
	readonly reactionCount: number;
	readonly pollChoices: NonNullable<Misskey.entities.Note['poll']>['choices'];
}

export interface NoteInputs extends Record<string, unknown> {
	readonly note: Misskey.entities.Note;
	readonly appear: Misskey.entities.Note;
	readonly isRenote: boolean;
	readonly pinned: boolean;
	readonly mock: boolean;
	readonly inChannel: string | null;
	readonly showContent: boolean;
	readonly collapsed: boolean;
	readonly renoteCollapsed: boolean;
	readonly muted: NoteMuted;
	readonly translating: boolean;
	readonly translation: Misskey.entities.NotesTranslateResponse | null;
	readonly parsed: mfm.MfmNode[] | null;
	readonly urls: readonly string[];
	readonly isLong: boolean;
	readonly showTicker: boolean;
	readonly canRenote: boolean;
	readonly settings: NoteSettings;
}

/** Stable per-note services; identities never change while the note lives. */
export interface NoteServices extends NoteMediaServices, NoteReactionServices, NotePollServices, NotePreviewServices {
	readonly i18n: { ts: Record<string, any>; tsx: Record<string, any> };
	readonly localHost: string;
	readonly me: { id: string; username: string } | null;
	/**
	 * False while the note is far offscreen, so decorative loops can rest. A
	 * separate channel instead of an input: only the Views that animate read it,
	 * so scrolling a note in or out of view does not re-render the whole note.
	 */
	readonly motion: SnapshotSource<boolean>;
	/** Streamed reaction and poll counts, read only by the Views that show them. */
	readonly live: SnapshotSource<NoteLive>;
	/** Element refs the shell anchors menus, pickers and tooltips to. */
	ref(name: 'root' | 'menuButton' | 'renoteButton' | 'renoteTime' | 'reactButton' | 'clipButton'): (el: HTMLElement | null) => void;
	reply(): void;
	renote(): void;
	toggleReact(): void;
	reactViaMfmEmoji(reaction: string): void;
	showMenu(): void;
	clip(): void;
	showRenoteMenu(): void;
	openThread(): void;
	onPostClick(ev: MouseEvent): void;
	onContextmenu(ev: MouseEvent): void;
	setShowContent(value: boolean): void;
	setCollapsed(value: boolean): void;
	expandRenote(): void;
	unmute(): void;
	updateReaction(reaction: string, delta: number): void;
	/** The media list registers how the 'o' shortcut opens its gallery. */
	registerGallery(open: (() => void) | null): void;
	// Shared application services.
	link(to: string): { href: string; onClick(ev: MouseEvent): void; onContextmenu(ev: MouseEvent): void };
	userPreview(user: string): (el: HTMLElement | null) => void;
	tooltip(text: string): (el: HTMLElement | null) => void;
	urlPreview(url: string): (el: HTMLElement | null) => void;
	urlPreviewEnabled(): boolean;
	/** A stable ref callback reporting the element's width to the latest listener. */
	widthRef(onWidth: (width: number) => void): (el: HTMLElement | null) => void;
	formatNumber(value: number): string;
	relativeTime(time: number, now: number): string;
	absoluteTime(time: number): string;
	avatarUrl(user: Misskey.entities.UserLite): string;
	decorationUrl(url: string): string;
	mentionAvatarUrl(username: string, host: string): string;
	staticImageUrl(url: string): string;
	proxiedImageUrl(url: string, type?: 'emoji' | 'avatar' | 'preview'): string;
	customEmoji(name: string, host: string | null, url: string | null, originalSize: boolean): { src: string | null; alt: string; muted: boolean };
	unicodeEmojiUrl(char: string): string;
	emojiName(char: string): string;
	colorizeEmoji(char: string): string;
	customEmojiMenu(ev: MouseEvent, name: string, host: string | null, reaction: boolean): void;
	unicodeEmojiMenu(ev: MouseEvent, emoji: string, reaction: boolean): void;
	mfmClick(ev: string): void;
	search(query: string): void;
	instanceTicker(host: string | null, instance: Misskey.entities.UserLite['instance']): { name: string; favicon: string | null; color: string };
	urlInfo(url: string): { self: boolean; href: string; schema: string; hostname: string; port: string; pathname: string; query: string; hash: string };
	acct(user: Misskey.Acct): string;
	userPage(user: Misskey.Acct): string;
	notePage(note: { id: string }): string;
	nyaize(text: string): string;
	toUnicode(host: string): string;
	noteSummary(note: Misskey.entities.Note): string;
	isLong(note: Misskey.entities.Note): boolean;
}

export const note = defineMunIsland<NoteInputs, NoteServices>((inputs, context) => noteView(inputs, context.services));
if (import.meta.hot) import.meta.hot.accept('../components/MkNote.mun', module => {
	if (module) note.replaceRender((inputs, context) => module.noteView(inputs, context.services));
});
