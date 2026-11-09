/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/** Download the original via a blob: cross-origin <a download> is ignored.
 * CORS rejection is a failure, never an unexpected navigation. Resolution
 * means handed to the browser, not persisted to the user's disk.
 */
export async function downloadMedia(file: { url: string; name: string }, signal: AbortSignal): Promise<void> {
	const url = new URL(file.url, window.location.href);
	if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Unsupported media URL');
	const response = await window.fetch(url, { signal, credentials: 'same-origin', referrerPolicy: 'no-referrer' });
	if (!response.ok) throw new Error(`Media download failed: ${response.status}`);
	const blob = await response.blob();
	signal.throwIfAborted();
	const objectUrl = URL.createObjectURL(blob);
	const anchor = window.document.createElement('a');
	anchor.href = objectUrl;
	// Control characters and path separators cannot be part of a local filename.
	// eslint-disable-next-line no-control-regex
	anchor.download = file.name.replace(/[/\\\u0000-\u001f\u007f]/g, '_') || 'media';
	window.document.body.appendChild(anchor);
	try {
		anchor.click();
	} finally {
		anchor.remove();
		// Safari needs time to consume the blob. Release it even if the picker
		// is gone; don't retain all originals until unmount.
		window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
	}
}
