/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

declare module '*.mun' {
	export function noteView(inputs: import('../hybrid/note.js').NoteInputs, services: import('../hybrid/note.js').NoteServices): import('@mun-ui/core').ViewGraphValue;
	export function timelineView(inputs: import('../hybrid/timeline.js').TimelineInputs, services: import('../hybrid/timeline.js').TimelineServices): import('@mun-ui/core').ViewGraphValue;
}
