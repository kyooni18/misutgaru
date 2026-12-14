/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * FLIP for the sidebar's rail/full switch. Call before the layout changes; it
 * records where every visible element is, and the returned function, called
 * after the new layout has painted, moves each surviving element from its old
 * place to its new one. Elements that only exist in the new layout (labels,
 * the wordmark) fade and drift in. The curve matches the frame's width spring.
 */
const SELECTOR = 'button, a, i, img, svg, span, h1, h2, [class]';
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const DURATION = 380;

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
		for (const el of root.querySelectorAll<HTMLElement>(SELECTOR)) {
			const r = el.getBoundingClientRect();
			if (r.width === 0 && r.height === 0) continue;
			// Animate only the outermost moving element; its children ride along.
			if ([...moved].some(m => m.contains(el))) continue;
			const old = before.get(el);
			if (old == null) {
				if (el.closest('[data-flip-skip]')) continue;
				el.animate([{ opacity: 0, transform: 'translateX(-6px)' }, { opacity: 1, transform: 'none' }], { duration: DURATION, delay: 60, easing: EASE, fill: 'backwards' });
				moved.add(el);
				continue;
			}
			const dx = old.left - (r.left - now.left);
			const dy = old.top - (r.top - now.top);
			if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
			el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: DURATION, easing: EASE });
			moved.add(el);
		}
	};
}
