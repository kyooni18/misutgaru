/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Lazy island entry for the native notes timeline. Vue keeps the paginator,
// streaming and each note's state (MkNoteState.vue); Mün renders the whole
// list, notes included, from the snapshot below.
import { timelineView } from '../components/MkTimeline.mun';
import { defineMunIsland } from './mun-island.js';
import type { SnapshotSource } from './contracts.js';
import type { NoteInputs, NoteServices } from './note.js';

/** One note's live snapshot channel and stable services. */
export interface NoteEntry {
	readonly id: string;
	readonly inputs: SnapshotSource<NoteInputs>;
	readonly services: NoteServices;
}

export interface TimelineAd {
	readonly id: string;
	readonly url: string;
	readonly imageUrl: string;
	readonly place: string;
	readonly ratio: number;
	/** The ad links into this server and navigates in-app. */
	readonly self: boolean;
}

export interface TimelineRow {
	readonly id: string;
	/** null for a hidden note: only its separator and ad are shown. */
	readonly entry: NoteEntry | null;
	/** Day labels shown above the note when the date changes from the previous one. */
	readonly separator: { readonly prev: string; readonly next: string } | null;
	/** The ad shown below the note, chosen once per row. */
	readonly ad: TimelineAd | null;
	/**
	 * The tide line drawn above this note: it was the newest note shown before
	 * the reader last released the held queue, so every row above it is new
	 * since then. Session-only; null on every other row.
	 */
	readonly mark: { readonly newer: number; readonly label: string } | null;
}

export interface TimelineInputs extends Record<string, unknown> {
	readonly rows: readonly TimelineRow[];
	readonly queued: number;
	readonly blur: boolean;
	readonly canFetchOlder: boolean;
	readonly fetchingOlder: boolean;
	readonly animation: boolean;
	/** Older notes were requested and none remain: the history has ended. */
	readonly ended: boolean;
	/** The last request for older notes failed; the notes already shown stay. */
	readonly olderFailed?: boolean;
}

export interface TimelineServices {
	readonly i18n: { readonly ts: Record<string, any> };
	readonly host: string;
	releaseQueue(): void;
	fetchOlder(): void;
	/** Ref for the load-more button; fetches older notes when it scrolls into view. */
	loadMoreRef(el: HTMLElement | null): void;
	/** Mutes the ad and returns the replacement, if any. */
	reduceAd(ad: TimelineAd): TimelineAd | null;
	adLink(ad: TimelineAd): Record<string, unknown>;
	/** MkButton's press ripple, drawn into the button's [data-ripples] layer. */
	ripple(ev: MouseEvent): void;
}

export const timeline = defineMunIsland<TimelineInputs, TimelineServices>((inputs, context) => timelineView(inputs, context.services));
if (import.meta.hot) import.meta.hot.accept('../components/MkTimeline.mun', module => {
	if (module) timeline.replaceRender((inputs, context) => module.timelineView(inputs, context.services));
});
