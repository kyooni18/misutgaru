/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Services for MkNote.preview.mun, merged into the native note's services.
import type { NoteServiceContext } from '@/utility/note-native-services.js';

export interface NotePreviewServices {
}

export function createNotePreviewServices(context: NoteServiceContext): NotePreviewServices {
	void context;
	return {};
}
