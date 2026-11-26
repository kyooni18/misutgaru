/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Import only from lazy island entries. Mirrors a note's snapshot channels
// (motion, live reactions) into Mün States so only the Views that read one
// re-render when it changes, instead of the whole note.
import { State } from '@mun-ui/core';
import type { StateRef } from '@mun-ui/core';
import type { SnapshotSource } from './contracts.js';

// Keyed by the channel, which lives exactly as long as its note: the channel,
// its listener and this State are collected together.
const states = new WeakMap<SnapshotSource<unknown>, StateRef<unknown>>();

export function channelState<T>(source: SnapshotSource<T>): StateRef<T> {
	let state = states.get(source) as StateRef<T> | undefined;
	if (state == null) {
		const created = State(source.getSnapshot());
		source.subscribe(value => { created.value = value; });
		states.set(source, created as StateRef<unknown>);
		state = created;
	}
	return state;
}
