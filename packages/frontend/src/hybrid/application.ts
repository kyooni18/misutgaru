/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import type * as Misskey from 'misskey-js';
import type { SnapshotSource } from './contracts.js';

/** Deliberately excludes tokens and reactive account objects. */
export interface SessionSnapshot {
	readonly id: string;
	readonly username: string;
	readonly isAdmin: boolean;
	readonly isModerator: boolean;
}

export interface ApplicationServices {
	readonly session: SnapshotSource<Readonly<SessionSnapshot> | null>;
	readonly navigation: {
		readonly location: SnapshotSource<string>;
		push(path: string): void;
		replace(path: string): void;
	};
	api<E extends keyof Misskey.Endpoints>(
		endpoint: E,
		data: Misskey.Endpoints[E]['req'],
		signal?: AbortSignal,
	): Promise<Misskey.Endpoints[E]['res']>;
	confirm(options: { title?: string; text?: string; type?: 'question' | 'warning' }): Promise<{ canceled: boolean }>;
}
