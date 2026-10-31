/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
// Host adapter only. Mün components depend on application.ts, never this file.
import { watch } from 'vue';
import { $i } from '@/i.js';
import { mainRouter } from '@/router.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import type { ApplicationServices, SessionSnapshot } from './application.js';
import type { SnapshotSource } from './contracts.js';

function sessionSnapshot(): Readonly<SessionSnapshot> | null {
	return $i ? Object.freeze({
		id: $i.id,
		username: $i.username,
		isAdmin: $i.isAdmin,
		isModerator: $i.isModerator,
	}) : null;
}

const session: SnapshotSource<Readonly<SessionSnapshot> | null> = {
	getSnapshot: sessionSnapshot,
	subscribe(listener) {
		return watch(sessionSnapshot, listener, { flush: 'sync' });
	},
};

const location: SnapshotSource<string> = {
	getSnapshot: () => mainRouter.getCurrentFullPath(),
	subscribe(listener) {
		const change = ({ fullPath }: { fullPath: string }) => listener(fullPath);
		mainRouter.addListener('change', change);
		return () => { mainRouter.removeListener('change', change); };
	},
};

/** One service facade over the established owners; no second API client/store. */
export const vueApplicationServices = Object.freeze<ApplicationServices>({
	session,
	navigation: Object.freeze({
		location,
		push: (path: string) => mainRouter.pushByPath(path),
		replace: (path: string) => mainRouter.replaceByPath(path),
	}),
	api: (endpoint, data, signal) => misskeyApi(endpoint, { ...data }, undefined, signal),
	confirm: async options => (await import('@/os.js')).confirm({ type: 'question', ...options }),
});
