/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Where the timeline's tide line goes when the reader releases held notes:
 * above the note that was newest until now. A release that brings nothing in
 * keeps the line where it was, so it moves only when held notes arrive.
 */
export function releaseTide(mark: string | null, queued: number, newestId: string | undefined): string | null {
	return queued > 0 ? newestId ?? null : mark;
}
