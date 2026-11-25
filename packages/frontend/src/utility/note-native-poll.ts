/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Services for MkNote.poll.mun, merged into the native note's services.
import type { NoteServiceContext } from '@/utility/note-native-services.js';

export interface NotePollServices {
}

export function createNotePollServices(context: NoteServiceContext): NotePollServices {
	void context;
	return {};
}
