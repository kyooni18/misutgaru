/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Match the existing number animation's overlapping transitions, but release
// all outstanding animation frames when its native View disappears.
export function createNumberAnimator(update: (value: number) => void) {
	const frames = new Set<number>();
	let disposed = false;
	return {
		start(from: number, to: number) {
			if (disposed) return;
			let first: number | undefined;
			const step = (time: number) => {
				frames.delete(id);
				if (disposed) return;
				first ??= time;
				const elapsed = time - first;
				update(elapsed < 500 ? from + (to - from) * elapsed / 500 : to);
				if (elapsed < 500) {
					id = requestAnimationFrame(step);
					frames.add(id);
				}
			};
			let id = requestAnimationFrame(step);
			frames.add(id);
		},
		dispose() {
			disposed = true;
			for (const id of frames) cancelAnimationFrame(id);
			frames.clear();
		},
	};
}
