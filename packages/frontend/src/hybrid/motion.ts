/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Animation } from '@mun-ui/core';

/**
 * The one motion vocabulary for Mün views. Every `.animation(...)`, `.transition(...)`
 * and `keyframeAnimation` in a Mün island takes its timing from here, so the whole app
 * moves with one voice instead of per-file CSS durations and easings.
 *
 * The Mün engine already skips these under the OS reduced-motion preference; the
 * in-app animation setting is honored by passing `enabled: false`, which yields `null`
 * (an immediate change).
 */
export const motionPresets = {
	/** Hover and press tints: fast enough to feel attached to the pointer. */
	feedback: Animation.easeOut(0.12),
	/** State changes of one control: toggles, reveals, selection fills. */
	control: Animation.easeOut(0.2),
	/** Something moving to a new place (selection indicators, docks): a critically damped spring keeps velocity on retarget. */
	move: Animation.spring(0.32, 0.9),
	/** Content arriving: a decelerating curve that settles without overshoot. */
	enter: Animation.timingCurve(0.23, 1, 0.32, 1, 0.45),
	/** Content leaving: short, so it never holds the user's attention. */
	exit: Animation.easeOut(0.16),
	/** Deliberately springy accents (reaction bursts, playful hovers). */
	bounce: Animation.spring(0.35, 0.6),
} as const;

export type MotionKind = keyof typeof motionPresets;

export function motion(enabled: boolean, kind: MotionKind = 'feedback'): Animation | null {
	return enabled ? motionPresets[kind] : null;
}

/** One revolution per 0.9s for activity indicators; essential feedback, so it is not tied to the animation setting. */
export const spinAnimation = Animation.linear(0.9).repeatForever(false);
export const spinKeyframes = [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }];

/**
 * Arrival pulse for unread indicators: three beats (3s), then the dot rests
 * solid. Bounded under 5s so it never needs a pause control (GIG MOTION-02).
 */
export const attentionAnimation = Animation.easeInOut(1).repeatCount(3, false);
export const attentionKeyframes = [
	{ opacity: 1, transform: 'scale(1)', offset: 0 },
	{ opacity: 1, transform: 'scale(1)', offset: 0.3 },
	{ opacity: 0.2, transform: 'scale(0.6)', offset: 0.65 },
	{ opacity: 1, transform: 'scale(1)', offset: 1 },
];
