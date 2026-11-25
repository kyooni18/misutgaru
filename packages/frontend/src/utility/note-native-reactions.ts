/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Services for MkNote.reactions.mun, merged into the native note's services.
import type { NoteServiceContext } from '@/utility/note-native-services.js';

export interface NoteReactionServices {
}

export function createNoteReactionServices(context: NoteServiceContext): NoteReactionServices {
	void context;
	return {};
}
