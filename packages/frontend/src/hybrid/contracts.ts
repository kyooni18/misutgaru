/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/** This module must remain free of renderer and reactivity imports. */
export type Dispose = () => void;

export interface SnapshotSource<T> {
	getSnapshot(): T;
	/** Notifications are synchronous; subscribing does not send an initial value. */
	subscribe(listener: (snapshot: T) => void): Dispose;
}

export interface IslandContext<P, S = unknown> {
	readonly inputs: SnapshotSource<Readonly<P>>;
	readonly services: S;
	readonly signal: AbortSignal;
	emit(name: string, payload?: unknown): void;
}

export interface IslandDefinition<P = Record<string, unknown>, S = unknown> {
	/** The renderer owns all descendants of host until disposal. */
	mount(host: HTMLElement, context: IslandContext<P, S>): Dispose;
}

export type IslandLoader<P = Record<string, unknown>, S = unknown> =
	() => Promise<IslandDefinition<P, S>>;

/** A notification channel, not an additional application store. */
export function createSnapshotChannel<T>(initial: T) {
	let current = initial;
	const listeners = new Set<(value: T) => void>();
	return {
		getSnapshot: () => current,
		subscribe(listener: (value: T) => void): Dispose {
			listeners.add(listener);
			return () => { listeners.delete(listener); };
		},
		publish(value: T) {
			if (Object.is(current, value)) return;
			current = value;
			for (const listener of [...listeners]) listener(value);
		},
	};
}
