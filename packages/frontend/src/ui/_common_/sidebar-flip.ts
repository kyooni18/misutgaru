/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * FLIP for the sidebar's rail/full switch. Call before the layout changes; it
 * records where every visible element is, and the returned function, called
 * after the new layout has painted, moves each surviving element from its old
 * place to its new one. Elements that only exist in the new layout (labels,
 * the wordmark) fade and drift in. Every child runs on one Mün spring with the
 * same response and damping as the frame's width spring (sidebar.mun), so the
 * children and the edge share a single clock.
 */
import { animate, motionValue, spring } from '@mun-ui/animation';

// Keep in step with `.animation(Animation.spring(response: 0.34, dampingFraction: 0.9))` in sidebar.mun.
const WIDTH_SPRING = { response: 0.34, dampingRatio: 0.9 };
const SELECTOR = 'button, a, i, img, svg, span, h1, h2, [class]';

export function flipLayout(root: HTMLElement): () => void {
	const before = new Map<Element, DOMRect>();
	const base = root.getBoundingClientRect();
	for (const el of root.querySelectorAll(SELECTOR)) {
		const r = el.getBoundingClientRect();
		if (r.width === 0 && r.height === 0) continue;
		before.set(el, new DOMRect(r.left - base.left, r.top - base.top, r.width, r.height));
	}
	return () => {
		if (!root.isConnected || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const now = root.getBoundingClientRect();
		const moved = new Set<Element>();
		const tracks: ((v: number) => void)[] = [];
		for (const el of root.querySelectorAll<HTMLElement>(SELECTOR)) {
			const r = el.getBoundingClientRect();
			if (r.width === 0 && r.height === 0) continue;
			// Animate only the outermost moving element; its children ride along.
			if ([...moved].some(m => m.contains(el))) continue;
			const old = before.get(el);
			if (old == null) {
				if (el.closest('[data-flip-skip]')) continue;
				tracks.push(v => {
					el.style.opacity = String(Math.min(1, Math.max(0, v)));
					el.style.translate = `${-6 * (1 - v)}px 0`;
				});
				moved.add(el);
				continue;
			}
			const dx = old.left - (r.left - now.left);
			const dy = old.top - (r.top - now.top);
			if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
			// `translate` leaves Mün's own `transform` (press scale) alone.
			tracks.push(v => { el.style.translate = `${dx * (1 - v)}px ${dy * (1 - v)}px`; });
			moved.add(el);
		}
		if (tracks.length === 0) return;
		const progress = motionValue(0);
		const paint = (v: number) => { for (const track of tracks) track(v); };
		paint(0);
		const stop = progress.subscribeValue(paint, { emitCurrent: false });
		void animate(progress, 1, spring(WIDTH_SPRING)).finished.finally(() => {
			stop();
			for (const el of moved) {
				(el as HTMLElement).style.translate = '';
				(el as HTMLElement).style.opacity = '';
			}
		});
	};
}
