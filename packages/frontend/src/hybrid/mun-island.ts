/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Import this module only from lazy island entries, never from the Vue shell.
import { State, viewHost } from '@mun-ui/core';
import type { ViewGraphValue } from '@mun-ui/core';
import { mount } from '@mun-ui/web';
import type { IslandContext, IslandDefinition } from './contracts.js';

type IslandRender<P, S> = (inputs: Readonly<P>, context: IslandContext<P, S>) => ViewGraphValue;

export function defineMunIsland<P, S = unknown>(
	render: IslandRender<P, S>,
): IslandDefinition<P, S> & { replaceRender(next: IslandRender<P, S>): void } {
	let currentRender = render;
	const revision = State(0);
	return {
		// An explicit HMR acceptance point. Vue and other islands stay mounted;
		// Mün reconciles this island and owns disposal of changed View types.
		replaceRender(next) {
			currentRender = next;
			revision.value++;
		},
		mount(host, context) {
			if (context.signal.aborted) return () => {};
			// Only this adapter knows about Mün State. Component identity remains
			// stable while replacement input snapshots invalidate the host body.
			const inputs = State(context.inputs.getSnapshot());
			const unsubscribe = context.inputs.subscribe(next => { inputs.value = next; });
			let unmount: (() => void) | undefined;
			let stopped = false;
			const dispose = () => {
				if (stopped) return;
				stopped = true;
				context.signal.removeEventListener('abort', dispose);
				unsubscribe();
				unmount?.();
			};
			try {
				unmount = mount(viewHost('MunIsland', render, {}, () => {
					revision.value;
					return currentRender(inputs.value, context);
				}), host);
				context.signal.addEventListener('abort', dispose, { once: true });
				if (context.signal.aborted) dispose();
				return dispose;
			} catch (error) {
				dispose();
				throw error;
			}
		},
	};
}
