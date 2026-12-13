/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Services for MkNote.poll.mun, merged into the native note's services.
// The vote flow follows MkPoll.vue.
import { host } from '@@/js/config.js';
import type { NoteServiceContext } from '@/utility/note-native-services.js';
import * as os from '@/os.js';
import { pleaseLogin } from '@/utility/please-login.js';
import { i18n } from '@/i18n.js';

export interface NotePollServices {
	/** Asks to log in and confirm, then votes. Resolves true once the vote is sent. */
	pollVote(noteId: string, choice: number, text: string): Promise<boolean>;
	/** MkPoll's remaining-time label. */
	pollRemaining(seconds: number): string;
}

export function createNotePollServices(context: NoteServiceContext): NotePollServices {
	void context;
	return {
		pollVote: async (noteId, choice, text) => {
			const isLoggedIn = await pleaseLogin({ openOnRemote: { type: 'lookup', url: `https://${host}/notes/${noteId}` } });
			if (!isLoggedIn) return false;
			const { canceled } = await os.confirm({
				type: 'question',
				text: i18n.tsx.voteConfirm({ choice: text }),
			});
			if (canceled) return false;
			// The shared dialog owns error reporting. Never replay an uncertain vote.
			return os.apiWithDialog('notes/polls/vote', { noteId, choice }).then(() => true, () => false);
		},
		pollRemaining: seconds => i18n.tsx._poll[
			seconds >= 86400 ? 'remainingDays' :
			seconds >= 3600 ? 'remainingHours' :
			seconds >= 60 ? 'remainingMinutes' : 'remainingSeconds'
		]({
			s: Math.floor(seconds % 60),
			m: Math.floor(seconds / 60) % 60,
			h: Math.floor(seconds / 3600) % 24,
			d: Math.floor(seconds / 86400),
		}),
	};
}
