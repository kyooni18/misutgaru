/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Services for MkNote.media.mun, merged into the native note's services.
import type { NoteServiceContext } from '@/utility/note-native-services.js';

export interface NoteMediaServices {
}

export function createNoteMediaServices(context: NoteServiceContext): NoteMediaServices {
	void context;
	return {};
}
