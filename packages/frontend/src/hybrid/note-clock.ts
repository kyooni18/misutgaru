/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Import only from lazy island entries. One low-resolution clock serves every
// native time label; only Views that read it re-render on each tick.
import { State } from '@mun-ui/core';

export const TIME_UPDATE_INTERVAL = 10000;
export const now = State(Date.now());

let timer: number | null = null;

function tick() { now.value = Date.now(); }

function sync() {
	if (window.document.visibilityState === 'visible') {
		tick();
		timer ??= window.setInterval(tick, TIME_UPDATE_INTERVAL);
	} else if (timer != null) {
		window.clearInterval(timer);
		timer = null;
	}
}

if (typeof window !== 'undefined') {
	window.document.addEventListener('visibilitychange', sync);
	sync();
}
